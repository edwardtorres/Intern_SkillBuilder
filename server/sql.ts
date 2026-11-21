import initSqlJs from 'sql.js'
import { referenceQueries } from '../content/private/sql.ts'
import type { SqlCheck } from '../content/types.ts'
import { queryRetail } from '../src/runner/sql-grade.ts'

let runtime: ReturnType<typeof initSqlJs> | undefined
const expected = new Map<string, SqlCheck[]>()

export async function sqlChecks(id: string) {
  const cached = expected.get(id)
  if (cached) return cached
  const runtimeInstance = await (runtime ??= initSqlJs().catch((error: unknown) => {
    runtime = undefined
    throw error
  }))
  const cases = [0, 1].map((variant) => ({ variant, expected: queryRetail(runtimeInstance, referenceQueries[id], variant) }))
  expected.set(id, cases)
  return cases
}
