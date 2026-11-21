import { CheckCircle2, CircleAlert, ClipboardList, FlaskConical, XCircle } from 'lucide-react'
import Markdown from 'react-markdown'
import type { Ref } from 'react'
import type { ChoiceResult, EditorLanguage, Problem, RunResult } from '../../content/types'
import { retailSchema } from '../../content/retail'
import type { Progress } from '../db'

export type TaskTab = 'task' | 'results'

export function format(value: unknown): string {
  return JSON.stringify(value) ?? 'No value'
}

function TestResults({ result, choice }: { result?: RunResult; choice?: ChoiceResult }) {
  if (choice) return <p className={choice.passed ? 'test-status good' : 'test-status bad'}>
    {choice.passed ? <CheckCircle2 size={17} /> : <CircleAlert size={17} />} {choice.explanation}
  </p>
  if (!result) return <p className="muted">Results will appear after you run or submit your work.</p>
  if (result.error) return <p role="status" className="test-status bad"><CircleAlert size={17} />{result.error}</p>
  const passed = result.cases.filter((test) => test.passed).length
  const elapsed = result.cases.reduce((total, test) => total + test.runtime, 0)
  const first = result.cases.find((test) => !test.passed)

  return <>
    <div className="results-heading">
      <strong className={result.cases.length > 0 && passed === result.cases.length ? 'good' : ''}>
        {result.cases.length ? passed + '/' + result.cases.length + ' passed' : 'Query preview'}
      </strong><span>{(result.cases.length ? elapsed : result.runtime ?? 0).toFixed(2)} ms</span>
    </div>
    <ul className="case-list">
      {result.cases.map((test, index) => <li key={index}>
        {test.passed ? <CheckCircle2 size={15} className="good" /> : <XCircle size={15} className="bad" />}
        <span>{test.label ?? (test.hidden ? 'Hidden case ' + result.cases.slice(0, index + 1).filter((item) => item.hidden).length : 'Example ' + (index + 1))}</span>
        <span>{test.passed ? 'Passed' : 'Failed'} · {test.runtime.toFixed(2)} ms</span>
      </li>)}
    </ul>
    {first && result.grid && <p className="test-status bad">{first.label}. {first.error}</p>}
    {first && !result.grid && <div className="failing-case">
      <h3>First failing case</h3>
      <dl>
        <div><dt>Input</dt><dd><code>{format(first.input)}</code></dd></div>
        {first.hidden ? <div><dt>Result</dt><dd>{first.error || 'Hidden case failed. Work through the input by hand.'}</dd></div> : <>
          <div><dt>Expected</dt><dd><code>{format(first.expected)}</code></dd></div>
          <div><dt>{first.error ? 'Error' : 'Received'}</dt><dd><code>{first.error || format(first.actual)}</code></dd></div>
        </>}
      </dl>
    </div>}
    {result.grid && <div className="sql-results">
      <p className="muted">{result.grid.rowCount} {result.grid.rowCount === 1 ? 'row' : 'rows'}{result.grid.rowCount > result.grid.rows.length ? ' · showing first ' + result.grid.rows.length : ''}</p>
      <div className="sql-table-scroll" tabIndex={0} role="region" aria-label="SQL results grid">
        <table>
          <thead><tr>{result.grid.columns.map((column, index) => <th scope="col" key={index}>{column}</th>)}</tr></thead>
          <tbody>{result.grid.rows.map((row, index) => <tr key={index}>
            {row.map((cell, col) => <td key={col}>{cell === null ? <em>NULL</em> : cell}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </div>}
  </>
}

interface TaskProps {
  panelRef: Ref<HTMLElement>
  problem: Problem
  language: EditorLanguage
  progress: Progress
  result?: RunResult
  choice?: ChoiceResult
  tab: TaskTab
  changeTab(tab: TaskTab): void
  running: boolean
  reference: string
  referenceBusy: boolean
  reveal(): void
  hideReference(): void
  interview?: boolean
}

export function Task({ panelRef, problem, language, progress, result, choice, tab, changeTab, running, reference, referenceBusy, reveal, hideReference, interview }: TaskProps) {
  return <section ref={panelRef} className="task-panel glass-card" aria-label="Problem task">
    <div className="task-tabs" aria-label="Workspace views">
      <button onClick={() => changeTab('task')} aria-pressed={tab === 'task'}><ClipboardList size={17} /> Task</button>
      <button onClick={() => changeTab('results')} aria-pressed={tab === 'results'}><FlaskConical size={16} /> Results</button>
      {progress.solved && !interview && <span className="solved-label"><CheckCircle2 size={15} /> Solved</span>}
    </div>
    <div className="task-content" aria-live={tab === 'results' ? 'polite' : undefined}>
      {tab === 'task' ? <>
        <div className="task-meta"><span className={'difficulty ' + problem.difficulty.toLowerCase()}>{problem.difficulty}</span><span>{problem.pattern}</span></div>
        <h2>{problem.title}</h2>
        <div className="markdown"><Markdown>{problem.prompt}</Markdown></div>
        {problem.type === 'code' && <>
          <h3>Examples</h3>
          <div className="examples">{problem.visible.map(({ args, expected }, index) => <div key={index}>
            <dl>
              <div><dt>Input</dt><dd><code>{problem.entry}({args.map(format).join(', ')})</code></dd></div>
              <div><dt>Output</dt><dd><code>{format(expected)}</code></dd></div>
            </dl>
          </div>)}</div>
          <h3>Constraints</h3>
          <ul className="constraints">{problem.constraints.map((text) => <li key={text}>{text}</li>)}</ul>
        </>}
        {problem.type === 'sql' && <>
          <h3>Output columns</h3>
          <p className="sql-columns"><code>{problem.columns.join(', ')}</code></p>
          <p className="muted">{problem.ordered ? 'Use the requested row order. Column aliases can vary.' : 'Row order and column aliases can vary.'}</p>
          <details className="sql-schema">
            <summary>Retail database schema</summary>
            {Object.entries(retailSchema).map(([table, columns]) => <div key={table}>
              <h3>{table}</h3>
              <ul>{columns.map((column) => <li key={column}><code>{column}</code></li>)}</ul>
            </div>)}
          </details>
        </>}
        {(problem.type === 'sql' || problem.type === 'code') && !interview && <div className="reference">
            {progress.failures >= 3
              ? <button className="text-button" disabled={referenceBusy} onClick={reference ? hideReference : reveal}>{reference ? 'Hide reference solution' : 'Show reference solution'}</button>
              : <small>Reference unlocks after three failed submissions.</small>}
            {progress.assisted && <small>Assisted · 50% mastery credit</small>}
            {reference && <pre aria-label={'Reference solution in ' + language}><code>{reference}</code></pre>}
        </div>}
      </> : running ? <p className="muted" role="status">Checking your work…</p> : <TestResults result={result} choice={choice} />}
    </div>
  </section>
}
