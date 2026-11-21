import type { Database, SqlJsStatic } from 'sql.js'
import { seedRetail } from '../../content/retail.ts'
import type { SqlCell, SqlGrid } from '../../content/types.ts'

export function runQuery(db: Database, query: string): SqlGrid {
  const command = query.replace(/^(?:\s+|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/, '')
  if (!/^(SELECT|WITH)\b/i.test(command)) throw new Error('Enter one read-only SELECT or WITH query.')
  let grid: SqlGrid | undefined
  for (const statement of db.iterateStatements(command)) {
    if (grid) throw new Error('Enter one SQL statement at a time.')
    const columns = statement.getColumnNames()
    const rows: SqlCell[][] = []
    if (!columns.length) throw new Error('Your query needs to return a result set.')
    while (statement.step()) {
      if (rows.length >= 10_000) throw new Error('This query returned more than 10,000 rows. Check your joins and filters.')
      rows.push(statement.get().map((value) => {
        if (value instanceof Uint8Array) throw new Error('Return text, numbers, or NULL for this exercise.')
        return value
      }))
    }
    grid = { columns, rows }
  }
  if (!grid) throw new Error('The query did not produce a result set.')
  return grid
}

export function queryRetail(sql: SqlJsStatic, query: string, variant: number) {
  const db = new sql.Database()
  try {
    seedRetail(db, variant)
    return runQuery(db, query)
  } finally {
    db.close()
  }
}

export function gradeSql(actual: SqlGrid, expected: SqlGrid, ordered: boolean): string | undefined {
  if (actual.columns.length !== expected.columns.length) return 'Expected ' + expected.columns.length + ' columns.'
  if (actual.rows.length !== expected.rows.length) return 'Expected ' + expected.rows.length + ' rows, received ' + actual.rows.length + '.'
  const encode = (grid: SqlGrid) => grid.rows.map((row) => JSON.stringify(row.map((value) =>
    typeof value === 'number' && !Number.isFinite(value) ? { number: String(value) } : value)))
  const actualRows = encode(actual)
  const expectedRows = encode(expected)
  if (!ordered) {
    actualRows.sort()
    expectedRows.sort()
  }
  if (actualRows.some((row, index) => row !== expectedRows[index])) {
    return ordered ? 'Row values or their order differ from the expected result.' : 'Row values differ from the expected result.'
  }
}
