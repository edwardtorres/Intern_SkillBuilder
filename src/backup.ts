import { behavioralCriteria, competencies, starFields } from '../content/behavioral.ts'
import { rubric } from '../content/interview.ts'
import { db } from './db.ts'
import type { PrepDatabase } from './db.ts'

export const backupTables = ['progress', 'attempts', 'chat', 'drafts', 'settings', 'review', 'interviews', 'stories', 'activity'] as const
type Table = (typeof backupTables)[number]
type Row = Record<string, unknown>
export interface Backup {
  format: 'intern-prep'
  version: 1
  exportedAt: string
  tables: Record<Table, Row[]>
}

export const backupLimit = 25 * 1024 * 1024
const row = (value: unknown): value is Row => value !== null && typeof value === 'object' && !Array.isArray(value)
const string = (value: unknown): value is string => typeof value === 'string'
const key = (value: unknown): value is string => string(value) && value.length > 0 && value.length <= 240
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const at = (value: unknown): value is number => integer(value) && value <= 8_640_000_000_000_000
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const boolean = (value: unknown): value is boolean => typeof value === 'boolean'
const allowed = (value: unknown, ...values: unknown[]) => values.includes(value)
const list = (value: unknown, test: (item: unknown) => boolean) => Array.isArray(value) && value.every(test)
const optional = (value: unknown, check: (item: unknown) => boolean) => value === undefined || check(value)
const language = (value: unknown) => allowed(value, 'javascript', 'python', 'java', 'cpp', 'sql')

function object(value: unknown, check: (value: Row) => boolean) {
  return row(value) && check(value)
}

function result(value: unknown) {
  return object(value, (data) => list(data.cases, (test) => object(test, (entry) =>
    boolean(entry.passed) && number(entry.runtime) && optional(entry.input, Array.isArray) &&
    optional(entry.error, string) && optional(entry.hidden, boolean) && optional(entry.label, string))) &&
    optional(data.error, string) && optional(data.runtimeUnavailable, boolean) && optional(data.runtime, number) &&
    optional(data.grid, (grid) => object(grid, (entry) => integer(entry.rowCount) && list(entry.columns, string) &&
      list(entry.rows, (line) => list(line, (cell) => cell === null || string(cell) || (typeof cell === 'number' && Number.isFinite(cell)))))))
}

const choice = (value: unknown) => object(value, (data) => boolean(data.passed) && string(data.explanation))
const feedback = (value: unknown) => object(value, (data) =>
  allowed(data.rating, 'strong', 'developing', 'needs-work') &&
  object(data.questions, (questions) => Object.keys(behavioralCriteria).every((name) => string(questions[name]))))
const interviewFeedback = (value: unknown) => object(value, (data) =>
  string(data.summary) && list(data.improvements, string) &&
  object(data.scores, (scores) => Object.keys(rubric).every((name) => allowed(scores[name], 1, 2, 3, 4))))

const validators: Record<Table, (record: Row) => boolean> = {
  progress: (data) => key(data.problemId) && boolean(data.solved) && integer(data.failures)
    && allowed(data.hintLevel, 0, 1, 2, 3) && boolean(data.assisted),
  attempts: (data) => integer(data.id) && key(data.problemId) && at(data.at) && number(data.elapsed)
    && allowed(data.action, 'run', 'submit') && allowed(data.outcome, 'pass', 'fail', 'error')
    && optional(data.language, language) && optional(data.result, result) && optional(data.choiceResult, choice)
    && optional(data.behavioralFeedback, feedback),
  chat: (data) => integer(data.id) && key(data.problemId) && allowed(data.role, 'learner', 'assistant') && string(data.text),
  drafts: (data) => key(data.id) && string(data.code),
  settings: (data) => data.id === 'default' && allowed(data.language, 'javascript', 'python') && allowed(data.timer, 30, 45),
  review: (data) => key(data.problemId) && at(data.dueAt) && allowed(data.step, 0, 1, 2) && allowed(data.failures, 0, 1),
  interviews: (data) => key(data.id) && allowed(data.track, 'mock', 'dsa', 'oop', 'sql', 'git', 'systems', 'web', 'behavioral') &&
    allowed(data.minutes, 30, 45) && at(data.startedAt) && at(data.deadlineAt) && data.deadlineAt >= data.startedAt &&
    optional(data.endedAt, at) && optional(data.feedback, interviewFeedback) &&
    list(data.exercises, (item) => object(item, (exercise) => key(exercise.problemId) && language(exercise.language) &&
      string(exercise.work) && string(exercise.notes) && optional(exercise.selection, integer) &&
      optional(exercise.result, result) && optional(exercise.choiceResult, choice) && optional(exercise.graded, boolean))),
  stories: (data) => key(data.id) && string(data.title) && at(data.updatedAt) &&
    list(data.tags, (tag) => typeof tag === 'string' && Object.hasOwn(competencies, tag)) &&
    object(data.star, (star) => Object.keys(starFields).every((name) => string(star[name]))),
  activity: (data) => integer(data.id) && key(data.problemId) && at(data.at) && (
    data.type === 'assisted' || (data.type === 'hint' && allowed(data.level, 1, 2, 3)) ||
    (data.type === 'baseline' && allowed(data.level, 0, 1, 2, 3) && boolean(data.assisted))),
}

export function parseBackup(text: string): Backup {
  if (text.length > backupLimit) throw new Error('Choose an Intern Prep backup under 25 MiB.')
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('This file is not valid JSON.') }
  if (!row(value) || value.format !== 'intern-prep' || value.version !== 1 || !row(value.tables) ||
    !string(value.exportedAt) || !Number.isFinite(Date.parse(value.exportedAt))) {
    throw new Error('This file is not a supported Intern Prep backup.')
  }
  for (const table of backupTables) {
    const keys = new Set<string | number>()
    const field = table === 'progress' || table === 'review' ? 'problemId' : 'id'
    const records = value.tables[table]
    if (!list(records, (record) => {
      if (!row(record) || !validators[table](record)) return false
      const id = record[field] as string | number
      if (keys.has(id)) return false
      keys.add(id)
      return true
    })) throw new Error('The backup contains invalid or duplicate ' + table + ' records.')
  }
  return value as unknown as Backup
}

export async function exportBackup(database: PrepDatabase = db): Promise<Backup> {
  const tables = await database.transaction('r', backupTables.map((table) => database.table(table)), async () =>
    Object.fromEntries(await Promise.all(backupTables.map(async (table) => [table, await database.table(table).toArray()]))) as Backup['tables'])
  return { format: 'intern-prep', version: 1, exportedAt: new Date().toISOString(), tables }
}

export async function importBackup(backup: Backup, database: PrepDatabase = db) {
  await database.transaction('rw', backupTables.map((table) => database.table(table)), async () => {
    for (const name of backupTables) {
      const table = database.table(name)
      await table.clear()
      await table.bulkAdd(backup.tables[name])
    }
  })
}
