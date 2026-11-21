import { problems } from '../content'
import { starterFor } from '../content/native'
import type { Language, TrackId } from '../content/types'
import type { InterviewExercise, InterviewFeedback, InterviewSession } from '../content/interview'
import { db } from './db'
import { gradeWork, workSummary } from './grade-work'
import type { Judge0Availability } from './use-judge0-health'

type Selection = TrackId | 'mock'
const reviews = new Map<string, Promise<void>>()

export function chooseInterviewProblems(selection: Selection, solved: Set<string>, availability?: Judge0Availability) {
  const candidates = problems.filter((problem) => problem.track === (selection === 'mock' ? 'dsa' : selection)
    && (problem.type !== 'code' || !problem.nativeOnly || availability?.[problem.nativeOnly]))
  const unsolved = candidates.filter(({ id }) => !solved.has(id))
  if (selection !== 'mock') return (unsolved.length ? unsolved : candidates).slice(0, 1)
  const easy = unsolved.find(({ difficulty }) => difficulty === 'Easy')
  const medium = unsolved.find(({ difficulty }) => difficulty === 'Medium')
  return easy && medium ? [easy, medium] : []
}

export async function startInterview(track: Selection, minutes: InterviewSession['minutes'], language: Language, availability?: Judge0Availability) {
  return db.transaction('rw', db.interviews, db.progress, async () => {
    const now = Date.now()
    const current = (await db.interviews.toArray()).find((item) => !item.endedAt && item.deadlineAt > now)
    if (current) return current.id
    const scores = await db.progress.toArray()
    const chosen = chooseInterviewProblems(track, new Set(scores.filter(({ solved }) => solved).map(({ problemId }) => problemId)), availability)
    if (!chosen.length) throw new Error(track === 'mock'
      ? 'A mock interview needs one unsolved easy and one unsolved medium DSA problem.'
      : 'This track has no interview exercises yet.')
    const id = crypto.randomUUID()
    await db.interviews.add({
      id, track, minutes, startedAt: now, deadlineAt: now + minutes * 60_000,
      exercises: chosen.map((problem) => {
        const editor = problem.type === 'code' && problem.nativeOnly ? problem.nativeOnly : language
        return {
          problemId: problem.id, language: editor, notes: '',
          work: problem.type === 'sql' ? problem.starter : problem.type === 'code' ? starterFor(problem, editor) : '',
        }
      }),
    })
    return id
  })
}

export async function saveInterviewExercise(id: string, problemId: string, change: Partial<InterviewExercise>) {
  const at = Date.now()
  await db.transaction('rw', db.interviews, async () => {
    const session = await db.interviews.get(id)
    if (!session || session.endedAt || at >= session.deadlineAt) return
    await db.interviews.update(id, { exercises: session.exercises.map((exercise) =>
      exercise.problemId === problemId ? { ...exercise, ...change } : exercise) })
  })
}

export async function endInterview(id: string) {
  const at = Date.now()
  await db.transaction('rw', db.interviews, async () => {
    const session = await db.interviews.get(id)
    if (session && !session.endedAt) {
      await db.interviews.update(id, { endedAt: Math.min(at, session.deadlineAt) })
    }
  })
}

export function reviewFinishedInterview(session: InterviewSession) {
  const current = reviews.get(session.id)
  if (current) return current
  const work = gradeAndReview(session).finally(() => { reviews.delete(session.id) })
  reviews.set(session.id, work)
  return work
}

async function gradeAndReview(session: InterviewSession) {
  const exercises = await Promise.all(session.exercises.map(async (exercise) => {
    if (exercise.graded) return exercise
    const problem = problems.find(({ id }) => id === exercise.problemId)
    if (!problem) throw new Error('An interview exercise is no longer available.')
    const { result, choiceResult, outcome } = await gradeWork(problem, exercise, 'submit')
    if (outcome === 'error') throw new Error(result?.error || 'The interview runner could not grade your work.')
    return { ...exercise, result, choiceResult, graded: true }
  }))
  if (!await db.interviews.update(session.id, { exercises })) return
  const response = await fetch('/api/interviews/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({ exercises: exercises.map((exercise) => {
      const problem = problems.find(({ id }) => id === exercise.problemId)
      const work = problem && 'options' in problem ? problem.options[exercise.selection ?? -1] ?? '' : exercise.work
      return {
        problemId: exercise.problemId, language: exercise.language,
        work: work.slice(0, 8000), notes: exercise.notes.slice(0, 2400),
        results: problem?.type === 'behavioral' ? 'Evaluate the written response without automated tests.' : workSummary(exercise.result, exercise.choiceResult).slice(0, 1800),
      }
    }) }),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(typeof body?.message === 'string' ? body.message : 'The interview review could not reach the local API.')
  }
  const feedback: InterviewFeedback = await response.json()
  await db.interviews.update(session.id, { feedback })
}
