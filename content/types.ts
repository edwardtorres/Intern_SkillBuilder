export type TrackId = 'dsa' | 'oop' | 'sql' | 'git' | 'systems' | 'web' | 'behavioral'
export type Difficulty = 'Easy' | 'Medium'
export type Language = 'javascript' | 'python'
export type NativeLanguage = 'java' | 'cpp'
export type CodingLanguage = Language | NativeLanguage
export type EditorLanguage = CodingLanguage | 'sql'
export type HintLevel = 0 | 1 | 2 | 3
export type RevealedHint = Exclude<HintLevel, 0>

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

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
  native?: Partial<Record<NativeLanguage, { starter: string; signature: string }>>
  nativeOnly?: NativeLanguage
  visible: TestCase[]
  constraints: string[]
  hints: [string, string, string]
}

export interface ChoiceProblem extends ProblemBase {
  type: 'choice' | 'bug'
  options: string[]
  snippet?: string
}

export interface SqlProblem extends ProblemBase {
  type: 'sql'
  starter: string
  columns: string[]
  ordered: boolean
  hints: [string, string, string]
}

export interface BehavioralProblem extends ProblemBase {
  type: 'behavioral'
  competencies: import('./behavioral.ts').Competency[]
}

export type Problem = CodingProblem | ChoiceProblem | SqlProblem | BehavioralProblem
export type SqlCell = string | number | null

export interface SqlGrid {
  columns: string[]
  rows: SqlCell[][]
}

export interface SqlCheck {
  variant: number
  expected: SqlGrid
}

export interface TestResult {
  passed: boolean
  runtime: number
  input?: Json[]
  expected?: Json
  actual?: unknown
  error?: string
  hidden?: boolean
  label?: string
}

export interface RunResult {
  cases: TestResult[]
  error?: string
  runtimeUnavailable?: boolean
  grid?: SqlGrid & { rowCount: number }
  runtime?: number
}

export interface ChoiceResult {
  passed: boolean
  explanation: string
}
