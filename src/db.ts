import Dexie from 'dexie'
import type { Table } from 'dexie'
import type { ChoiceResult, HintLevel, Language, Problem, RunResult } from '../content/types'

export interface Progress {
  problemId: string
  solved: boolean
  failures: number
  hintLevel: HintLevel
  assisted: boolean
}

export interface Attempt {
  id?: number
  problemId: string
  at: number
  elapsed: number
  action: 'run' | 'submit'
  outcome: 'pass' | 'fail' | 'error'
  language?: Language
  result?: RunResult
  choiceResult?: ChoiceResult
}

export interface ChatTurn {
  id?: number
  problemId: string
  role: 'learner' | 'assistant'
  text: string
}

export interface Settings {
  id: 'default'
  language: Language
  timer: 30 | 45
}

class PrepDatabase extends Dexie {
  progress!: Table<Progress, string>
  attempts!: Table<Attempt, number>
  chat!: Table<ChatTurn, number>
  drafts!: Table<{ id: string; code: string }, string>
  settings!: Table<Settings, string>

  constructor() {
    super('intern-prep')
    this.version(1).stores({
      progress: 'problemId',
      attempts: '++id, problemId, at',
      chat: '++id, problemId',
      drafts: 'id',
      settings: 'id',
    })
  }
}

export const db = new PrepDatabase()
export const defaultSettings: Settings = { id: 'default', language: 'javascript', timer: 30 }

export function blankProgress(problemId: string): Progress {
  return { problemId, solved: false, failures: 0, hintLevel: 0, assisted: false }
}

export async function recordAttempt(attempt: Attempt, coding: boolean) {
  return db.transaction('rw', db.progress, db.attempts, db.chat, async () => {
    await db.attempts.add(attempt)
    if (attempt.action !== 'submit') return
    const progress = await db.progress.get(attempt.problemId) ?? blankProgress(attempt.problemId)
    if (attempt.outcome === 'pass' && !progress.solved) {
      progress.solved = true
      if (coding) {
        await db.chat.add({ problemId: attempt.problemId, role: 'assistant', text: 'You passed every test. How would you explain the time and space complexity of your approach in an interview?' })
      }
    } else if (attempt.outcome === 'fail') {
      progress.failures += 1
    }
    await db.progress.put(progress)
  })
}

export function updateProgress(problemId: string, update: (progress: Progress) => void) {
  return db.transaction('rw', db.progress, async () => {
    const progress = await db.progress.get(problemId) ?? blankProgress(problemId)
    update(progress)
    await db.progress.put(progress)
  })
}

export function mastery(problems: Problem[], progress: Map<string, Progress>) {
  let total = 0
  let credit = 0
  for (const problem of problems) {
    const weight = problem.difficulty === 'Medium' ? 2 : 1
    total += weight
    const score = progress.get(problem.id)
    if (score?.solved) credit += weight * (score.assisted ? 0.5 : [1, 0.9, 0.75, 0.6][score.hintLevel])
  }
  return total ? Math.round(credit / total * 100) : 0
}

export function streak(attempts: Attempt[], now = new Date()) {
  const day = (date: Date) => date.toLocaleDateString('en-CA')
  const practiced = new Set(attempts.map(({ at }) => day(new Date(at))))
  const date = new Date(now)
  if (!practiced.has(day(date))) date.setDate(date.getDate() - 1)
  let total = 0
  while (practiced.has(day(date))) {
    total += 1
    date.setDate(date.getDate() - 1)
  }
  return total
}

export async function resetProgress() {
  await db.transaction('rw', db.progress, db.attempts, db.chat, db.drafts, async () => {
    await Promise.all([db.progress.clear(), db.attempts.clear(), db.chat.clear(), db.drafts.clear()])
  })
}
