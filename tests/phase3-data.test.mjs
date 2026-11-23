import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { coding } from '../content/coding.ts'
import { backupTables, exportBackup, importBackup, parseBackup } from '../src/backup.ts'
import { PrepDatabase } from '../src/db.ts'
import { practiceStats } from '../src/stats.ts'

const date = (day, hour = 12) => new Date(2026, 10, day, hour).getTime()
const [mirror, vouchers] = coding
const attempt = (problemId, at, outcome) => ({ problemId, at, outcome, action: 'submit', elapsed: 50 })
const progress = { problemId: mirror.id, solved: true, failures: 0, hintLevel: 2, assisted: false }
const review = { problemId: mirror.id, dueAt: date(22), step: 0, failures: 0 }
const story = {
  id: 'test-story', title: 'Demo handoff', updatedAt: date(20), tags: ['teamwork'],
  star: { situation: 'New demo', task: 'Help testers', action: 'Wrote instructions', result: 'Saved four minutes' },
}
const interview = {
  id: 'test-interview', track: 'dsa', minutes: 30, startedAt: date(20), deadlineAt: date(20) + 1800000, endedAt: date(20) + 10000,
  exercises: [{ problemId: mirror.id, language: 'java', work: 'boolean mirrorSku(String sku) { return true; }', notes: 'Review edge cases.' }],
  feedback: { summary: 'Review complexity.', improvements: ['Practice examples.', 'Mention assumptions.'],
    scores: { problemSolving: 3, correctness: 2, complexity: 2, communication: 4 } },
}

test('phase 3 migration keeps every prior table and adds known hint and assistance baselines', async (t) => {
  const name = 'phase-three-migration-fixture'
  const legacy = new Dexie(name)
  legacy.version(3).stores({
    progress: 'problemId', attempts: '++id, problemId, at', chat: '++id, problemId', drafts: 'id',
    settings: 'id', review: 'problemId, dueAt', interviews: 'id, startedAt', stories: 'id, updatedAt',
  })
  const fixtures = {
    progress, attempts: { ...attempt(mirror.id, date(20), 'pass'), id: 1 },
    chat: { id: 1, problemId: mirror.id, role: 'learner', text: 'Hint?' },
    drafts: { id: mirror.id + ':python', code: 'draft' }, settings: { id: 'default', language: 'python', timer: 45 },
    review, interviews: interview, stories: story,
  }
  for (const [table, value] of Object.entries(fixtures)) await legacy.table(table).add(value)
  legacy.close()
  const database = new PrepDatabase(name)
  t.after(async () => { database.close(); await Dexie.delete(name) })
  for (const [table, value] of Object.entries(fixtures)) assert.deepEqual(await database.table(table).toArray(), [value])
  const [baseline] = await database.activity.toArray()
  assert.equal(baseline.type, 'baseline')
  assert.equal(baseline.level, 2)
  assert.equal(baseline.problemId, mirror.id)
})

test('stats track first solves, dated hints, streaks, coaching trends, and recommendations', () => {
  const attempts = [
    attempt(mirror.id, date(19), 'fail'), attempt(mirror.id, date(20), 'pass'), attempt(mirror.id, date(21), 'pass'),
    attempt(vouchers.id, date(22), 'fail'), { ...attempt(vouchers.id, date(23), 'pass'), action: 'run' },
  ]
  const events = [{ type: 'hint', level: 1, problemId: mirror.id, at: date(19) },
    { type: 'hint', level: 2, problemId: mirror.id, at: date(21) }]
  const data = practiceStats([mirror, vouchers, ...coding.slice(2, 4)], attempts, events, [progress], [interview], [story], [review], new Date(date(23, 16)))
  assert.deepEqual(data.trend.slice(-5).map(({ solves }) => solves), [0, 1, 0, 0, 0])
  assert.deepEqual(data.trend.slice(-5).map(({ mastery }) => mastery.dsa), [0, 23, 19, 19, 19])
  assert.equal(data.current, 5)
  assert.equal(data.best, 5)
  assert.deepEqual(data.hints, [1, 1, 0])
  assert.equal(data.weakest[0].tag, mirror.pattern)
  assert.equal(data.recommended[0].id, mirror.id)
  assert.equal(data.recommended.length, 3)
  assert.equal(data.coverage.find(({ tag }) => tag === 'teamwork').count, 1)
  assert.equal(data.rubricTrend[0].feedback.scores.communication, 4)
})

test('JSON backup round-trips every store and invalid imports leave existing data intact', async (t) => {
  const source = new PrepDatabase('backup-source')
  const target = new PrepDatabase('backup-target')
  t.after(async () => { await source.delete(); await target.delete() })
  await source.progress.add(progress)
  await source.attempts.add(attempt(mirror.id, date(20), 'pass'))
  await source.chat.add({ problemId: mirror.id, role: 'assistant', text: 'What do you notice?' })
  await source.drafts.add({ id: mirror.id + ':python', code: 'draft' })
  await source.settings.add({ id: 'default', language: 'python', timer: 45 })
  await source.review.add(review)
  await source.interviews.add(interview)
  await source.stories.add(story)
  await source.activity.add({ problemId: mirror.id, at: date(21), type: 'hint', level: 2 })
  const backup = await exportBackup(source)
  const valid = parseBackup(JSON.stringify(backup))
  await target.stories.add({ ...story, id: 'replaced' })
  await importBackup(valid, target)
  assert.deepEqual((await exportBackup(target)).tables, backup.tables)
  assert.equal(Object.keys(backup.tables).length, backupTables.length)
  assert.throws(() => parseBackup('{ invalid }'), /not valid JSON/)
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, version: 2 })), /supported/)
  const bad = structuredClone(valid)
  bad.tables.attempts.push(bad.tables.attempts[0])
  assert.throws(() => parseBackup(JSON.stringify(bad)), /duplicate attempts/)
  await assert.rejects(importBackup(bad, target))
  assert.deepEqual((await exportBackup(target)).tables, backup.tables)
})
