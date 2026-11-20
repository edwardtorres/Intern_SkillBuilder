import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Braces, Check, ChevronDown, CircleHelp, Play, Send } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { problems, tracks } from '../../content'
import type { ChoiceResult, Language, Problem, RunResult, TestCase } from '../../content/types'
import { apiRequest, errorMessage } from '../api'
import { blankProgress, db, defaultSettings, recordAttempt, updateProgress } from '../db'
import type { Attempt } from '../db'
import { Tutor } from '../components/Tutor'
import { format, Task } from '../components/Task'
import type { TaskTab } from '../components/Task'
import { runners } from '../runner'
import { BackLink, MissingPage } from './Tracks'

const Editor = lazy(() => import('../components/CodeEditor'))
const labels = { javascript: 'JavaScript', python: 'Python' }
const extensions = { javascript: 'js', python: 'py' }

export function WorkspacePage() {
  const { problemId } = useParams()
  const problem = problems.find(({ id }) => id === problemId)
  const settings = useLiveQuery(async () => await db.settings.get('default') ?? defaultSettings)
  if (!problem) return <MissingPage />
  if (!settings) return <main id="main" className="page-gutter interior"><p role="status">Loading workspace…</p></main>
  return <Workspace key={problem.id} problem={problem} defaultLanguage={settings.language} />
}

function Workspace({ problem, defaultLanguage }: { problem: Problem; defaultLanguage: Language }) {
  const isCoding = problem.type === 'code'
  const [language, setLanguage] = useState(defaultLanguage)
  const [drafts, setDrafts] = useState<Partial<Record<Language, string>>>({})
  const [selection, setSelection] = useState<number>()
  const [tab, setTab] = useState<TaskTab>('task')
  const [busy, setBusy] = useState<Attempt['action']>()
  const [latest, setLatest] = useState<RunResult>()
  const [choice, setChoice] = useState<ChoiceResult>()
  const [message, setMessage] = useState('')
  const [reference, setReference] = useState('')
  const [referenceBusy, setReferenceBusy] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const [saved, setSaved] = useState(true)
  const taskPanel = useRef<HTMLElement>(null)
  const request = useRef<AbortController | null>(null)
  const referenceRequest = useRef<AbortController | null>(null)
  const sessionStart = useRef(Date.now())
  const draftVersion = useRef(0)
  const draftKey = problem.id + ':' + language
  const savedDraft = useLiveQuery(async () => await db.drafts.get(draftKey) ?? null, [draftKey])
  const progress = useLiveQuery(() => db.progress.get(problem.id), [problem.id]) ?? blankProgress(problem.id)
  const lastAttempt = useLiveQuery(() => db.attempts.where('problemId').equals(problem.id).last(), [problem.id])
  const code = isCoding ? drafts[language] ?? savedDraft?.code ?? problem.starter[language] : ''
  const track = tracks.find(({ id }) => id === problem.track)!
  const result = latest ?? (lastAttempt?.language === language ? lastAttempt?.result : undefined)
  const answerResult = choice ?? lastAttempt?.choiceResult

  useEffect(() => () => {
    request.current?.abort()
    referenceRequest.current?.abort()
  }, [])
  useEffect(() => {
    if (!celebrating) return
    const timer = window.setTimeout(() => setCelebrating(false), 1600)
    return () => window.clearTimeout(timer)
  }, [celebrating])

  function edit(value: string) {
    const version = ++draftVersion.current
    setDrafts((current) => ({ ...current, [language]: value }))
    setSaved(false)
    void db.drafts.put({ id: draftKey, code: value }).then(() => {
      if (version === draftVersion.current) setSaved(true)
    }).catch(() => setMessage('The browser could not save your draft.'))
  }

  async function check(action: Attempt['action']) {
    if (request.current || (isCoding && savedDraft === undefined) || (!isCoding && selection === undefined)) return
    const controller = new AbortController()
    request.current = controller
    setMessage('')
    setBusy(action)
    setTab('results')
    if (window.matchMedia('(max-width: 670px)').matches) taskPanel.current?.scrollIntoView({ block: 'start' })
    setChoice(undefined)
    setLatest(undefined)
    const started = Date.now()
    const attempt: Attempt = {
      problemId: problem.id, at: started, elapsed: started - sessionStart.current, action, outcome: 'error',
    }
    try {
      if (isCoding) {
        const tests: (TestCase & { hidden?: boolean })[] = [...problem.visible]
        if (action === 'submit') {
          const response = await apiRequest(problem.id, 'hidden', undefined, controller.signal)
          const { cases }: { cases: TestCase[] } = await response.json()
          tests.push(...cases.map((test) => ({ ...test, hidden: true })))
        }
        const result = await runners[language].run({ code, entry: problem.entry, tests }, controller.signal)
        attempt.language = language
        attempt.result = result
        attempt.outcome = result.runtimeUnavailable ? 'error'
          : result.error || result.cases.some((test) => !test.passed) ? 'fail' : 'pass'
        setLatest(result)
      } else {
        const response = await apiRequest(problem.id, 'answer', { choice: selection }, controller.signal)
        const answer: ChoiceResult = await response.json()
        attempt.outcome = answer.passed ? 'pass' : 'fail'
        attempt.choiceResult = answer
        setChoice(answer)
      }
    } catch (error) {
      if (controller.signal.aborted) return
      setMessage(errorMessage(error))
    } finally {
      if (!controller.signal.aborted) {
        try {
          await recordAttempt(attempt, isCoding)
          sessionStart.current = started
          if (action === 'submit' && attempt.outcome === 'pass') setCelebrating(true)
        } catch {
          setMessage('The browser could not save this attempt.')
        } finally {
          request.current = null
          setBusy(undefined)
        }
      }
    }
  }

  async function reveal() {
    if (progress.failures < 3 || referenceRequest.current) return
    const controller = new AbortController()
    referenceRequest.current = controller
    setReferenceBusy(true)
    setMessage('')
    try {
      const response = await apiRequest(problem.id, 'reference', { language, failures: progress.failures }, controller.signal)
      const { code }: { code: string } = await response.json()
      await updateProgress(problem.id, (score) => { score.assisted = true })
      setReference(code)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(errorMessage(error))
    } finally {
      referenceRequest.current = null
      setReferenceBusy(false)
    }
  }

  const firstFailure = result?.cases.find((test) => !test.passed)
  const resultSummary = answerResult?.explanation ?? result?.error ?? (result
    ? result.cases.filter((test) => test.passed).length + '/' + result.cases.length + ' cases passed.'
      + (firstFailure?.input ? ' First failing input: ' + format(firstFailure.input) + '.'
        + (firstFailure.hidden ? '' : ' Expected: ' + format(firstFailure.expected) + '. Received: ' + (firstFailure.error ?? format(firstFailure.actual))) : '')
    : '')

  return (
    <main id="main" className="workspace page-gutter">
      <div className="workspace-crumb">
        <BackLink to={'/track/' + track.id}>{track.title}</BackLink>
        <span>{problem.title}</span>
      </div>
      <h1 className="sr-only">{problem.title}</h1>
      {message && <p className="workspace-error" role="alert">{message}</p>}
      <div className="workspace-grid">
        <Task panelRef={taskPanel} problem={problem} language={language} progress={progress} result={result} choice={answerResult} tab={tab} changeTab={setTab}
          running={Boolean(busy)} reference={reference} referenceBusy={referenceBusy} reveal={() => void reveal()} hideReference={() => setReference('')} />
        <section className="editor-panel glass-card" aria-label={isCoding ? 'Code solution' : 'Answer choices'}>
          <div className="editor-top panel-heading">
            <h2>{isCoding ? <Braces size={18} aria-hidden="true" /> : <CircleHelp size={18} aria-hidden="true" />}{isCoding ? 'Code' : 'Your answer'}</h2>
            {isCoding && <label className="language-picker">
              <span className="sr-only">Programming language</span>
              <select value={language} disabled={Boolean(busy) || referenceBusy} onChange={(event) => {
                setLanguage(event.target.value as Language)
                setReference('')
                setLatest(undefined)
              }}>
                {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                <option disabled>Java · Coming soon</option>
                <option disabled>C++ · Coming soon</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>}
          </div>
          {isCoding ? <>
            <div className="editor-file"><span>{problem.entry}.{extensions[language]}</span><span>{saved ? <><Check size={13} /> Saved locally</> : 'Saving…'}</span></div>
            <div className="editor-body">
              {savedDraft === undefined && drafts[language] === undefined
                ? <p className="editor-loading">Loading draft…</p>
                : <Suspense fallback={<p className="editor-loading">Loading editor…</p>}>
                  <Editor key={language} language={language} value={code} onChange={edit} />
                </Suspense>}
            </div>
          </> : <div className="answer-body">
            {problem.snippet && <pre><code>{problem.snippet}</code></pre>}
            <fieldset disabled={Boolean(busy)}>
              <legend className="sr-only">Select the best answer</legend>
              {problem.options.map((option, index) => <label key={option}>
                <input type="radio" name="answer" checked={selection === index} onChange={() => setSelection(index)} />
                <span>{option}</span>
              </label>)}
            </fieldset>
          </div>}
          <div className="editor-actions">
            <span>{isCoding ? 'Run examples or submit all tests.' : 'Choose one answer.'}</span>
            <div className="button-row">
              {isCoding && <button className="secondary-button" disabled={Boolean(busy) || savedDraft === undefined} onClick={() => void check('run')}><Play size={15} />{busy === 'run' ? 'Running…' : 'Run'}</button>}
              <button className="primary-button" disabled={Boolean(busy) || (isCoding ? savedDraft === undefined : selection === undefined)} onClick={() => void check('submit')}><Send size={15} />{busy === 'submit' ? 'Checking…' : 'Submit'}</button>
            </div>
          </div>
        </section>
        <Tutor problem={problem} work={isCoding ? code : problem.options[selection ?? -1] ?? ''} language={isCoding ? language : undefined}
          resultSummary={resultSummary} progress={progress} celebrating={celebrating} />
      </div>
    </main>
  )
}
