import type { HintLevel } from '../content/types.ts'

export interface ReviewItem {
  problemId: string
  dueAt: number
  step: 0 | 1 | 2
  failures: 0 | 1
}

export type ReviewEvent =
  | { type: 'hint'; level: HintLevel }
  | { type: 'assisted' }
  | { type: 'submit'; outcome: 'pass' | 'fail' | 'error'; thirdMissBeforeSolve: boolean }

const intervals = [1, 3, 7]

export function scheduleReview(problemId: string, at: number, step: ReviewItem['step'] = 0): ReviewItem {
  const day = new Date(at)
  day.setHours(0, 0, 0, 0)
  day.setDate(day.getDate() + intervals[step])
  return { problemId, dueAt: day.getTime(), step, failures: 0 }
}

export function nextReview(problemId: string, item: ReviewItem | undefined, event: ReviewEvent, at: number): ReviewItem | undefined {
  const qualifies = event.type === 'assisted'
    || (event.type === 'hint' && event.level >= 2)
    || (event.type === 'submit' && event.thirdMissBeforeSolve)

  if (qualifies) return scheduleReview(problemId, at)
  if (!item || item.dueAt > at) return item
  if (event.type === 'hint' && event.level > 0) return scheduleReview(problemId, at)
  if (event.type !== 'submit' || event.outcome === 'error') return item
  if (event.outcome === 'fail') return item.failures === 1 ? scheduleReview(problemId, at) : { ...item, failures: 1 }
  if (item.step === 2) return undefined
  return scheduleReview(problemId, at, item.step === 0 ? 1 : 2)
}
