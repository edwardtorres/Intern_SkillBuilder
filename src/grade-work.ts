import type { ChoiceResult, CodingLanguage, Problem, SqlCheck, TestCase } from '../content/types'
import { isNativeLanguage } from '../content/native'
import { apiRequest } from './api'
import type { Attempt } from './db'
import { runners } from './runner'
import { nativeRunners } from './runner/native'
import { sqlRunner } from './runner/sql'

interface Work {
  work: string
  language: CodingLanguage
  selection?: number
}

export async function gradeWork(
  problem: Problem, { work, language, selection }: Work, action: Attempt['action'], signal?: AbortSignal,
): Promise<Pick<Attempt, 'outcome' | 'language' | 'result' | 'choiceResult'>> {
  if (problem.type === 'code') {
    if (isNativeLanguage(language)) {
      const result = await nativeRunners[language].run({ problemId: problem.id, code: work, action }, signal)
      return { language, result, outcome: outcomeFor(result) }
    }
    const tests: (TestCase & { hidden?: boolean })[] = [...problem.visible]
    if (action === 'submit') {
      const response = await apiRequest(problem.id, 'hidden', undefined, signal)
      const { cases }: { cases: TestCase[] } = await response.json()
      tests.push(...cases.map((test) => ({ ...test, hidden: true })))
    }
    const result = await runners[language].run({ code: work, entry: problem.entry, tests }, signal)
    return { language, result, outcome: outcomeFor(result) }
  }
  if (problem.type === 'sql') {
    let checks: SqlCheck[] = []
    if (action === 'submit') {
      const response = await apiRequest(problem.id, 'sql-checks', undefined, signal)
      const data: { cases: SqlCheck[] } = await response.json()
      checks = data.cases
    }
    const result = await sqlRunner.run({ query: work, ordered: problem.ordered, checks }, signal)
    return { language: 'sql', result, outcome: outcomeFor(result) }
  }
  if (problem.type === 'behavioral') return { outcome: work.trim() ? 'pass' : 'fail' }
  if (selection === undefined) return { outcome: 'fail', choiceResult: { passed: false, explanation: 'No answer selected.' } }
  const response = await apiRequest(problem.id, 'answer', { choice: selection }, signal)
  const answer: ChoiceResult = await response.json()
  return { outcome: answer.passed ? 'pass' : 'fail', choiceResult: answer }
}

function outcomeFor(result: NonNullable<Attempt['result']>): Attempt['outcome'] {
  if (result.runtimeUnavailable) return 'error'
  return result.error || result.cases.some((test) => !test.passed) ? 'fail' : 'pass'
}

export function workSummary(result?: Attempt['result'], choice?: ChoiceResult): string {
  if (choice) return (choice.passed ? 'Correct. ' : 'Incorrect. ') + choice.explanation
  if (!result) return ''
  if (result.error) return result.error
  const first = result.cases.find((test) => !test.passed)
  const passed = result.cases.filter((test) => test.passed).length
  const caseSummary = result.cases.length ? passed + '/' + result.cases.length + ' cases passed.' : ''
  const grid = result.grid ? ' Query returned ' + result.grid.rowCount + ' rows. First rows: ' + JSON.stringify(result.grid.rows.slice(0, 3)) + '.' : ''
  const detail = first?.input
    ? ' First failing input: ' + JSON.stringify(first.input) + '.' + (first.hidden ? '' : ' Expected: ' + JSON.stringify(first.expected) + '. Received: ' + (first.error ?? JSON.stringify(first.actual)))
    : first?.error ? ' ' + first.error : ''
  return (caseSummary + grid + detail).trim()
}
