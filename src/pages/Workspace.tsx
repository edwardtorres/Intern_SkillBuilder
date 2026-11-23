import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Braces, Check, ChevronDown, CircleHelp, Play, Send } from 'lucide-react'
import { useParams, useSearchParams } from 'react-router-dom'
import { problems, tracks } from '../../content'
import { isNativeLanguage, nativeLanguageNames, starterFor } from '../../content/native'
import type { ChoiceResult, CodingLanguage, EditorLanguage, Problem, RunResult } from '../../content/types'
import type { InterviewExercise } from '../../content/interview'
import { apiRequest, errorMessage } from '../api'
import { blankProgress, db, defaultSettings, recordAttempt, updateProgress } from '../db'
import type { Attempt } from '../db'
import { Tutor } from '../components/Tutor'
import { Task } from '../components/Task'
import type { TaskTab } from '../components/Task'
import { gradeWork, workSummary } from '../grade-work'
import { BackLink, MissingPage } from './Tracks'
import { BehavioralWorkspace } from './Behavioral'
import { useNativeHealth } from '../use-native-health'

const Editor = lazy(() => import('../components/CodeEditor'))
const labels = { javascript: 'JavaScript', python: 'Python', ...nativeLanguageNames }
const extensions = { javascript: 'js', python: 'py', java: 'java', cpp: 'cpp' }
const languages = Object.keys(labels) as CodingLanguage[]

export function WorkspacePage() {
  const { problemId } = useParams()
  const [search] = useSearchParams()
  const problem = problems.find(({ id }) => id === problemId)
  const settings = useLiveQuery(async () => await db.settings.get('default') ?? defaultSettings)
  const reviewItem = useLiveQuery(async () => problemId && search.has('review') ? await db.review.get(problemId) ?? null : null, [problemId, search.has('review')])
  if (!problem) return <MissingPage />
  if (problem.type === 'behavioral') return <BehavioralWorkspace key={problem.id} problem={problem} />
  if (!settings || (search.has('review') && reviewItem === undefined)) return <main id="main" tabIndex={-1} className="page-gutter interior"><p role="status">Loading workspace…</p></main>
  const reviewRound = reviewItem && reviewItem.dueAt <= Date.now() ? reviewItem.dueAt : undefined
  return <Workspace key={problem.id + (search.has('review') ? ':review' : '')} problem={problem} defaultLanguage={settings.language} reviewRound={reviewRound} />
}

interface WorkspaceProps {
  problem: Problem
  defaultLanguage: CodingLanguage
  reviewRound?: number
  interview?: { exercise: InterviewExercise; save(change: Partial<InterviewExercise>): Promise<void> }
}

export function Workspace({ problem, defaultLanguage, reviewRound, interview }: WorkspaceProps) {
  const isCoding = problem.type === 'code'
  const isSql = problem.type === 'sql'
  const hasEditor = isCoding || isSql
  const [language, setLanguage] = useState<CodingLanguage>(() =>
    (isCoding && problem.nativeOnly) || interview?.exercise.language || defaultLanguage)
  const availability = useNativeHealth(isCoding)
  const offline = isCoding && isNativeLanguage(language) && !availability[language]
  const editorLanguage: EditorLanguage = isSql ? 'sql' : language
  const [review] = useState(reviewRound)
  const [drafts, setDrafts] = useState<Partial<Record<EditorLanguage, string>>>(
    interview ? { [editorLanguage]: interview.exercise.work } : {},
  )
  const [selection, setSelection] = useState(interview?.exercise.selection)
  const [notes, setNotes] = useState(interview?.exercise.notes ?? '')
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
  const draftKey = problem.id + ':' + editorLanguage + (review === undefined ? '' : ':review:' + review)
  const savedDraft = useLiveQuery(async () => ({ key: draftKey, record: interview ? undefined : await db.drafts.get(draftKey) }), [draftKey, Boolean(interview)])
  const draftLoaded = Boolean(interview || savedDraft?.key === draftKey)
  const progress = useLiveQuery(() => db.progress.get(problem.id), [problem.id]) ?? blankProgress(problem.id)
  const lastAttempt = useLiveQuery(() => interview || review !== undefined ? undefined : db.attempts.where('problemId').equals(problem.id).last(), [problem.id, Boolean(interview), review])
  const starter = isCoding ? starterFor(problem, language) : isSql ? problem.starter : ''
  const code = drafts[editorLanguage] ?? (draftLoaded ? savedDraft?.record?.code : undefined) ?? starter
  const track = tracks.find(({ id }) => id === problem.track)!
  const result = latest ?? (interview?.exercise.language === language ? interview.exercise.result : undefined) ?? (lastAttempt?.language === editorLanguage ? lastAttempt?.result : undefined)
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

  function saveWork(change: Partial<InterviewExercise>) {
    return interview?.save(change).catch(() => setMessage('The browser could not save your interview work.'))
  }

  function edit(value: string) {
    const version = ++draftVersion.current
    setDrafts((current) => ({ ...current, [editorLanguage]: value }))
    setSaved(false)
    const write = interview ? interview.save({ work: value, language }) : db.drafts.put({ id: draftKey, code: value })
    void write.then(() => {
      if (version === draftVersion.current) setSaved(true)
    }).catch(() => setMessage('The browser could not save your draft.'))
  }

  async function check(action: Attempt['action']) {
    if (request.current || offline || (hasEditor && !draftLoaded) || (!hasEditor && selection === undefined)) return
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
      const graded = await gradeWork(problem, { work: code, language, selection }, action, controller.signal)
      Object.assign(attempt, graded)
      setLatest(graded.result)
      setChoice(graded.choiceResult)
      if (interview) await interview.save({ result: graded.result })
    } catch (error) {
      if (controller.signal.aborted) return
      setMessage(errorMessage(error))
    } finally {
      if (!controller.signal.aborted) {
        try {
          if (!interview) await recordAttempt(attempt, hasEditor)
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
      const response = await apiRequest(problem.id, 'reference', { language: editorLanguage, failures: progress.failures }, controller.signal)
      const { code }: { code: string } = await response.json()
      await updateProgress(problem.id, (score) => { score.assisted = true }, { type: 'assisted' })
      setReference(code)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(errorMessage(error))
    } finally {
      referenceRequest.current = null
      setReferenceBusy(false)
    }
  }

  const Container = interview ? 'section' : 'main'
  return (
    <Container className={'workspace' + (interview ? '' : ' page-gutter')} id={interview ? undefined : 'main'} tabIndex={interview ? undefined : -1}>
      {!interview && <div className="workspace-crumb">
        {review === undefined ? <BackLink to={'/track/' + track.id}>{track.title}</BackLink> : <BackLink to="/review">Review Queue</BackLink>}
        <span>{problem.title}</span>
      </div>}
      {!interview && <h1 className="sr-only">{problem.title}</h1>}
      {message && <p className="workspace-error" role="alert">{message}</p>}
      <div className="workspace-grid">
        <Task panelRef={taskPanel} problem={problem} language={editorLanguage} progress={progress} result={result} choice={answerResult} tab={tab} changeTab={setTab}
          running={Boolean(busy)} reference={reference} referenceBusy={referenceBusy} reveal={() => void reveal()} hideReference={() => setReference('')} interview={Boolean(interview)} />
        <section className="editor-panel glass-card" aria-label={hasEditor ? 'Code solution' : 'Answer choices'}>
          <div className="editor-top panel-heading">
            <h2>{hasEditor ? <Braces size={18} aria-hidden="true" /> : <CircleHelp size={18} aria-hidden="true" />}{isSql ? 'SQL Query' : isCoding ? 'Code' : 'Your answer'}</h2>
            {isCoding && <label className="language-picker">
              <span className="sr-only">Programming language</span>
              <select value={language} disabled={Boolean(busy) || referenceBusy} onChange={(event) => {
                const nextLanguage = event.target.value as CodingLanguage
                setLanguage(nextLanguage)
                setReference('')
                setLatest(undefined)
                if (interview) {
                  const work = drafts[nextLanguage] ?? starterFor(problem, nextLanguage)
                  setDrafts((current) => ({ ...current, [nextLanguage]: work }))
                  void saveWork({ language: nextLanguage, work, result: undefined })
                }
              }}>
                {languages.filter((value) => problem.nativeOnly ? value === problem.nativeOnly : !isNativeLanguage(value) || problem.native?.[value]).map((value) => {
                  const disabled = isNativeLanguage(value) && !availability[value]
                  return <option key={value} value={value} disabled={disabled}>{labels[value]}{disabled ? availability.checking ? ' · Checking…' : ' · Unavailable' : ''}</option>
                })}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>}
          </div>
          {hasEditor ? <>
            <div className="editor-file"><span>{isCoding ? problem.entry + '.' + extensions[language] : 'query.sql'}</span><span>{saved ? <><Check size={13} /> Saved locally</> : 'Saving…'}</span></div>
            <div className="editor-body">
              {!draftLoaded && drafts[editorLanguage] === undefined
                ? <p className="editor-loading">Loading draft…</p>
                : <Suspense fallback={<p className="editor-loading">Loading editor…</p>}>
                  <Editor key={editorLanguage} language={editorLanguage} value={code} onChange={edit} />
                </Suspense>}
            </div>
          </> : problem.type === 'behavioral' ? <div className="answer-body">
            <textarea className="interview-answer" aria-label="Your response" rows={12} maxLength={6000} value={code} onChange={(event) => edit(event.target.value)} />
          </div> : 'options' in problem && <div className="answer-body">
            {problem.snippet && <pre><code>{problem.snippet}</code></pre>}
            <fieldset disabled={Boolean(busy)}>
              <legend className="sr-only">Select the best answer</legend>
              {problem.options.map((option, index) => <label key={option}>
                <input type="radio" name="answer" checked={selection === index} onChange={() => {
                  setSelection(index)
                  void saveWork({ selection: index })
                }} />
                <span>{option}</span>
              </label>)}
            </fieldset>
          </div>}
          <div className="editor-actions">
            <span>{offline && isNativeLanguage(language) ? availability.checking ? 'Checking the local toolchain…' : availability.hints[language] : isSql ? 'Run your query to preview rows.' : isCoding ? 'Run the examples before submitting.' : problem.type === 'behavioral' ? 'Write your response in your own words.' : 'Choose one answer.'}</span>
            <div className="button-row">
              {hasEditor && <button className="secondary-button" disabled={Boolean(busy) || !draftLoaded || offline} onClick={() => void check('run')}><Play size={15} />{busy === 'run' ? 'Running…' : 'Run'}</button>}
              {!interview && <button className="primary-button" disabled={Boolean(busy) || (hasEditor ? !draftLoaded || offline : selection === undefined)} onClick={() => void check('submit')}><Send size={15} />{busy === 'submit' ? 'Checking…' : 'Submit'}</button>}
            </div>
          </div>
          {isCoding && !problem.nativeOnly && !availability.checking && (!availability.java || !availability.cpp) &&
            <p className="runner-notice">{[...new Set((['java', 'cpp'] as const).filter((value) => !availability[value]).map((value) => availability.hints[value]))].join(' ')}</p>}
        </section>
        {interview ? <section className="interview-notes glass-card" aria-labelledby="notes-title">
          <div className="panel-heading"><h2 id="notes-title">Think out loud</h2></div>
          <label className="sr-only" htmlFor="interview-notes">Think out loud notes</label>
          <textarea id="interview-notes" placeholder="Explain your approach, tradeoffs, and expected complexity…" value={notes} maxLength={2400}
            onChange={(event) => { const value = event.target.value; setNotes(value); void saveWork({ notes: value }) }} />
        </section> : <Tutor problem={problem} work={hasEditor ? code : 'options' in problem ? problem.options[selection ?? -1] ?? '' : ''}
          language={hasEditor ? editorLanguage : undefined} resultSummary={workSummary(result, answerResult)} progress={progress} celebrating={celebrating} reviewRound={review} />}
      </div>
    </Container>
  )
}
