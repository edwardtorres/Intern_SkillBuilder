import Dexie from 'dexie'
import type { Table } from 'dexie'
import type { ChoiceResult, EditorLanguage, HintLevel, Language, Problem, RunResult } from '../content/types.ts'
import type { InterviewSession } from '../content/interview.ts'
import type { BehavioralFeedback, Story } from '../content/behavioral.ts'
import { nextReview, scheduleReview } from './review.ts'
import type { ReviewEvent, ReviewItem } from './review.ts'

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
  language?: EditorLanguage
  result?: RunResult
  choiceResult?: ChoiceResult
  behavioralFeedback?: BehavioralFeedback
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

export type PracticeEvent = { id?: number; problemId: string; at: number } & (
  { type: 'hint'; level: Exclude<HintLevel, 0> }
  | { type: 'assisted' }
  | { type: 'baseline'; level: HintLevel; assisted: boolean }
)

export class PrepDatabase extends Dexie {
  progress!: Table<Progress, string>
  attempts!: Table<Attempt, number>
  chat!: Table<ChatTurn, number>
  drafts!: Table<{ id: string; code: string }, string>
  settings!: Table<Settings, string>
  review!: Table<ReviewItem, string>
  interviews!: Table<InterviewSession, string>
  stories!: Table<Story, string>
  activity!: Table<PracticeEvent, number>

  constructor(name = 'intern-prep') {
    super(name)
    this.version(1).stores({
      progress: 'problemId',
      attempts: '++id, problemId, at',
      chat: '++id, problemId',
      drafts: 'id',
      settings: 'id',
    })
    this.version(2).stores({
      review: 'problemId, dueAt',
      interviews: 'id, startedAt',
    }).upgrade(async (transaction) => {
      const progress = await transaction.table<Progress>('progress').toArray()
      const submissions = (await transaction.table<Attempt>('attempts').orderBy('at').toArray())
        .filter(({ action }) => action === 'submit')
      const byProblem = new Map<string, Attempt[]>()
      for (const submission of submissions) {
        const list = byProblem.get(submission.problemId) ?? []
        list.push(submission)
        byProblem.set(submission.problemId, list)
      }
      const migratedAt = Date.now()
      const queued = progress.flatMap((item) => {
        const attempts = byProblem.get(item.problemId) ?? []
        const firstPass = attempts.findIndex(({ outcome }) => outcome === 'pass')
        const beforePass = firstPass === -1 ? attempts : attempts.slice(0, firstPass)
        const thirdMiss = beforePass.filter(({ outcome }) => outcome === 'fail')[2]
        if (item.assisted || item.hintLevel >= 2) return [scheduleReview(item.problemId, migratedAt)]
        if (thirdMiss) return [scheduleReview(item.problemId, thirdMiss.at)]
        return attempts.length === 0 && item.failures >= 3 ? [scheduleReview(item.problemId, migratedAt)] : []
      })
      await transaction.table<ReviewItem>('review').bulkAdd(queued)
    })
    this.version(3).stores({ stories: 'id, updatedAt' })
    this.version(4).stores({ activity: '++id, at' }).upgrade(async (transaction) => {
      const at = Date.now()
      const progress = await transaction.table<Progress>('progress').toArray()
      await transaction.table<PracticeEvent>('activity').bulkAdd(progress.flatMap((item) =>
        item.hintLevel || item.assisted ? [{ problemId: item.problemId, at, type: 'baseline', level: item.hintLevel, assisted: item.assisted }] : []))
    })
  }
}

export const db = new PrepDatabase()
export const defaultSettings: Settings = { id: 'default', language: 'javascript', timer: 30 }

export function blankProgress(problemId: string): Progress {
  return { problemId, solved: false, failures: 0, hintLevel: 0, assisted: false }
}

export async function recordAttempt(attempt: Attempt, coding: boolean) {
  return db.transaction('rw', db.progress, db.attempts, db.chat, db.review, async () => {
    await db.attempts.add(attempt)
    if (attempt.action !== 'submit') return
    const progress = await db.progress.get(attempt.problemId) ?? blankProgress(attempt.problemId)
    await applyReviewEvent(attempt.problemId, {
      type: 'submit', outcome: attempt.outcome,
      thirdMissBeforeSolve: attempt.outcome === 'fail' && !progress.solved && progress.failures >= 2,
    }, attempt.at)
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

async function applyReviewEvent(problemId: string, event: ReviewEvent, at: number) {
  const item = await db.review.get(problemId)
  const updated = nextReview(problemId, item, event, at)
  if (updated === item) return
  if (updated) await db.review.put(updated)
  else await db.review.delete(problemId)
}

export function updateProgress(problemId: string, update: (progress: Progress) => void, event?: ReviewEvent) {
  return db.transaction('rw', db.progress, db.review, db.activity, async () => {
    const progress = await db.progress.get(problemId) ?? blankProgress(problemId)
    const previousHint = progress.hintLevel
    const previouslyAssisted = progress.assisted
    update(progress)
    const reviewEvent = event ?? (progress.hintLevel > previousHint ? { type: 'hint', level: progress.hintLevel } as const : undefined)
    const at = Date.now()
    if (reviewEvent) await applyReviewEvent(problemId, reviewEvent, at)
    if (reviewEvent?.type === 'hint' && reviewEvent.level !== 0) await db.activity.add({ problemId, at, type: 'hint', level: reviewEvent.level })
    if (!previouslyAssisted && progress.assisted) await db.activity.add({ problemId, at, type: 'assisted' })
    await db.progress.put(progress)
  })
}

export function mastery(problems: Problem[], progress: Map<string, Progress>) {
  if (problems.length && problems.every(({ type }) => type === 'behavioral')) {
    return Math.round(100 * problems.filter(({ id }) => progress.get(id)?.solved).length / problems.length)
  }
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
  await db.transaction('rw', [db.progress, db.attempts, db.chat, db.drafts, db.review, db.interviews, db.activity], async () => {
    await Promise.all([db.progress.clear(), db.attempts.clear(), db.chat.clear(), db.drafts.clear(), db.review.clear(), db.interviews.clear(), db.activity.clear()])
  })
}
