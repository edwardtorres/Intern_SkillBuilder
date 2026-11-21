import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import initSqlJs from 'sql.js'
import { sqlProblems, sqlQuestions } from '../content/sql.ts'
import { seedRetail, retailSchema } from '../content/retail.ts'
import { referenceQueries } from '../content/private/sql.ts'
import { choiceGrading } from '../content/private/questions.ts'
import { gradeSql, queryRetail, runQuery } from '../src/runner/sql-grade.ts'
import { nextReview } from '../src/review.ts'
import { PrepDatabase } from '../src/db.ts'

const localDay = (day, hour = 0) => new Date(2026, 10, day, hour).getTime()
const pass = { type: 'submit', outcome: 'pass', thirdMissBeforeSolve: false }
const miss = { ...pass, outcome: 'fail' }

test('review scheduling honors due dates and removes an item after three clean solves', () => {
  let item = nextReview('sku', undefined, { type: 'hint', level: 2 }, localDay(20, 18))
  assert.equal(item.dueAt, localDay(21))
  assert.equal(nextReview('sku', item, pass, localDay(20, 23)), item)
  item = nextReview('sku', item, miss, localDay(21))
  assert.equal(item.failures, 1)
  item = nextReview('sku', item, pass, localDay(21, 9))
  assert.equal(item.dueAt, localDay(24))
  assert.equal(item.step, 1)
  item = nextReview('sku', item, pass, localDay(25, 9))
  assert.equal(item.dueAt, localDay(32))
  assert.equal(item.step, 2)
  assert.equal(nextReview('sku', item, pass, localDay(32, 9)), undefined)
})

test('review struggles reset the schedule without reusing lifetime hint or failure counts', () => {
  const initial = nextReview('sku', undefined, { ...miss, thirdMissBeforeSolve: true }, localDay(20))
  const advanced = nextReview('sku', initial, pass, localDay(21))
  const failed = nextReview('sku', advanced, miss, localDay(24))
  for (const event of [miss, { type: 'hint', level: 1 }, { type: 'assisted' }]) {
    const reset = nextReview('sku', failed, event, localDay(24, 9))
    assert.deepEqual(reset, { problemId: 'sku', dueAt: localDay(25), step: 0, failures: 0 })
  }
  assert.equal(nextReview('sku', undefined, { type: 'hint', level: 1 }, localDay(20)), undefined)
  assert.equal(nextReview('sku', failed, { ...pass, outcome: 'error' }, localDay(24)), failed)
})

test('Phase 1 data survives the Dexie migration and old struggles seed reviews', async (t) => {
  const name = 'phase-one-migration-fixture'
  const legacy = new Dexie(name)
  legacy.version(1).stores({ progress: 'problemId', attempts: '++id, problemId, at', chat: '++id, problemId', drafts: 'id', settings: 'id' })
  const first = { problemId: 'old', solved: true, failures: 0, hintLevel: 2, assisted: false }
  const other = { ...first, problemId: 'after-pass', hintLevel: 0, failures: 3 }
  const oldAttempt = { id: 1, problemId: 'after-pass', action: 'submit', at: localDay(12), elapsed: 9000, outcome: 'pass' }
  const draft = { id: 'old:python', code: 'def solution(): return 42' }
  const chat = { id: 1, problemId: 'old', role: 'learner', text: 'I tried a loop.' }
  const settings = { id: 'default', language: 'python', timer: 45 }
  await legacy.table('progress').bulkPut([first, other])
  await legacy.table('attempts').add(oldAttempt)
  await legacy.table('attempts').bulkAdd([13, 14, 15].map((day) => ({ problemId: 'after-pass', action: 'submit', at: localDay(day), outcome: 'fail' })))
  await legacy.table('drafts').put(draft)
  await legacy.table('chat').add(chat)
  await legacy.table('settings').put(settings)
  legacy.close()
  const upgraded = new PrepDatabase(name)
  t.after(async () => { upgraded.close(); await Dexie.delete(name) })
  assert.deepEqual(await upgraded.progress.get('old'), first)
  assert.deepEqual(await upgraded.attempts.get(1), oldAttempt)
  assert.deepEqual(await upgraded.drafts.get(draft.id), draft)
  assert.deepEqual(await upgraded.chat.get(1), chat)
  assert.deepEqual(await upgraded.settings.get('default'), settings)
  assert.equal((await upgraded.review.get('old')).step, 0)
  assert.equal(await upgraded.review.get('after-pass'), undefined)
  assert.equal(await upgraded.interviews.count(), 0)
  assert.equal(await upgraded.stories.count(), 0)
})

test('adding the Story Bank preserves Phase 2A review items and interview sessions', async (t) => {
  const name = 'phase-two-a-migration-fixture'
  const legacy = new Dexie(name)
  legacy.version(2).stores({
    progress: 'problemId', attempts: '++id, problemId, at', chat: '++id, problemId', drafts: 'id',
    settings: 'id', review: 'problemId, dueAt', interviews: 'id, startedAt, status',
  })
  const item = { problemId: 'mirror-sku', dueAt: localDay(23), step: 1, failures: 0 }
  const session = { id: 'completed', startedAt: localDay(19), status: 'complete', notes: 'Check empty input.' }
  await legacy.table('review').add(item)
  await legacy.table('interviews').add(session)
  legacy.close()
  const upgraded = new PrepDatabase(name)
  t.after(async () => { upgraded.close(); await Dexie.delete(name) })
  assert.deepEqual(await upgraded.review.get(item.problemId), item)
  assert.deepEqual(await upgraded.interviews.get(session.id), session)
  assert.equal(await upgraded.stories.count(), 0)
})

test('all SQL reference queries produce nonempty results and pass grading on both seeds', async () => {
  const sql = await initSqlJs()
  assert.equal(sqlProblems.filter(({ difficulty }) => difficulty === 'Easy').length, 6)
  assert.equal(sqlProblems.filter(({ difficulty }) => difficulty === 'Medium').length, 6)
  assert.equal(sqlQuestions.length, 6)
  for (const question of sqlQuestions) assert.ok(question.options[choiceGrading[question.id][0]])
  const db = new sql.Database()
  seedRetail(db)
  for (const table of Object.keys(retailSchema)) {
    const count = runQuery(db, 'SELECT COUNT(*) FROM ' + table).rows[0][0]
    assert.ok(count >= 20 && count <= 200, table)
  }
  assert.throws(() => runQuery(db, 'SELECT * FROM stores; SELECT * FROM customers;'), /one SQL statement/)
  assert.throws(() => runQuery(db, 'WITH rows AS (SELECT 1) DELETE FROM stores'), /result set|read.only/)
  db.close()
  for (const { id, ordered, columns } of sqlProblems) {
    for (const variant of [0, 1]) {
      const actual = queryRetail(sql, referenceQueries[id], variant)
      const expected = queryRetail(sql, referenceQueries[id], variant)
      assert.ok(actual.rows.length, id)
      assert.equal(actual.columns.length, columns.length, id)
      assert.equal(gradeSql(actual, expected, ordered), undefined, id)
    }
  }
})

test('SQL grading ignores aliases and checks duplicates, value types, and requested order', () => {
  const expected = { columns: ['x'], rows: [[1], [2], [1]] }
  const reordered = { columns: ['alias'], rows: [[2], [1], [1]] }
  assert.equal(gradeSql(reordered, expected, false), undefined)
  assert.match(gradeSql(reordered, expected, true), /order/)
  assert.match(gradeSql({ ...reordered, rows: [[2], [2], [1]] }, expected, false), /values/)
  assert.match(gradeSql({ ...reordered, rows: [['1'], [2], [1]] }, expected, false), /values/)
  assert.match(gradeSql({ ...reordered, columns: ['a', 'b'] }, expected, false), /columns/)
  assert.match(gradeSql({ columns: ['x'], rows: [[Infinity]] }, { columns: ['x'], rows: [[null]] }, false), /values/)
})
