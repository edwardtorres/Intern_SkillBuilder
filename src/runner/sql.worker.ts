import initSqlJs from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { gradeSql, queryRetail } from './sql-grade'
import type { RunResult, SqlCheck } from '../../content/types'

export interface SqlRequest {
  query: string
  ordered: boolean
  checks: SqlCheck[]
}

self.addEventListener('message', async ({ data }: MessageEvent<SqlRequest>) => {
  let runtime
  try {
    runtime = await initSqlJs({ locateFile: () => wasm, useOldExtensionFunctions: false })
  } catch {
    self.postMessage({ type: 'result', result: { cases: [], error: 'The SQLite runtime could not start.', runtimeUnavailable: true } })
    return
  }
  self.postMessage({ type: 'ready' })
  const result: RunResult = { cases: [] }
  try {
    const started = performance.now()
    const grid = queryRetail(runtime, data.query, 0)
    result.runtime = performance.now() - started
    result.grid = { columns: grid.columns, rows: grid.rows.slice(0, 100), rowCount: grid.rows.length }
    for (const check of data.checks) {
      const start = performance.now()
      const actual = check.variant === 0 ? grid : queryRetail(runtime, data.query, check.variant)
      const error = gradeSql(actual, check.expected, data.ordered)
      result.cases.push({
        passed: !error, error, runtime: check.variant === 0 ? result.runtime : performance.now() - start,
        hidden: check.variant !== 0, label: check.variant === 0 ? 'Retail data' : 'Alternate retail data',
      })
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : 'SQLite could not run this query.'
  }
  self.postMessage({ type: 'result', result })
}, { once: true })
