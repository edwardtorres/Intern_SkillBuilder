export type TrackId = 'dsa' | 'oop' | 'sql' | 'git' | 'systems' | 'web' | 'behavioral'
export type Difficulty = 'Easy' | 'Medium'
export type Language = 'javascript' | 'python'
export type HintLevel = 0 | 1 | 2 | 3
export type RevealedHint = Exclude<HintLevel, 0>

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export interface TestCase {
  args: Json[]
  expected: Json
}

export interface ProblemBase {
  id: string
  title: string
  track: TrackId
  difficulty: Difficulty
  pattern: string
  prompt: string
}

export interface CodingProblem extends ProblemBase {
  type: 'code'
  entry: string
  starter: Record<Language, string>
  signature: Record<Language, string>
  visible: TestCase[]
  constraints: string[]
  hints: [string, string, string]
}

export interface ChoiceProblem extends ProblemBase {
  type: 'choice' | 'bug'
  options: string[]
  snippet?: string
}

export type Problem = CodingProblem | ChoiceProblem

export interface TestResult {
  passed: boolean
  runtime: number
  input?: Json[]
  expected?: Json
  actual?: unknown
  error?: string
  hidden?: boolean
}

export interface RunResult {
  cases: TestResult[]
  error?: string
  runtimeUnavailable?: boolean
}

export interface ChoiceResult {
  passed: boolean
  explanation: string
}
