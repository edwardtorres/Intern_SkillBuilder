import type { ChoiceResult, CodingLanguage, RunResult, TrackId } from './types.ts'

export const rubric = {
  problemSolving: 'Problem solving',
  correctness: 'Correctness',
  complexity: 'Complexity analysis',
  communication: 'Communication',
} as const

export interface InterviewFeedback {
  scores: Record<keyof typeof rubric, number>
  summary: string
  improvements: string[]
}

export interface InterviewExercise {
  problemId: string
  language: CodingLanguage
  work: string
  notes: string
  selection?: number
  result?: RunResult
  choiceResult?: ChoiceResult
  graded?: boolean
}

export interface InterviewSession {
  id: string
  track: TrackId | 'mock'
  minutes: 30 | 45
  startedAt: number
  deadlineAt: number
  endedAt?: number
  exercises: InterviewExercise[]
  feedback?: InterviewFeedback
}
