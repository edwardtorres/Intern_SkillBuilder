import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Clock3, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { behavioralCriteria, competencies } from '../../content/behavioral'
import type { BehavioralFeedback } from '../../content/behavioral'
import type { BehavioralProblem } from '../../content/types'
import { apiRequest, errorMessage } from '../api'
import { db, recordAttempt } from '../db'
import { BackLink } from './Tracks'
import { useTutorState } from '../use-tutor-state'

const limit = 6000
const duration = 120_000
const ratings = { strong: 'Strong', developing: 'Developing', 'needs-work': 'Needs work' }

export function BehavioralWorkspace({ problem }: { problem: BehavioralProblem }) {
  const tutorState = useTutorState()
  const key = problem.id + ':behavioral'
  const draft = useLiveQuery(async () => (await db.drafts.get(key))?.code ?? '', [key])
  const [edited, setEdited] = useState<string>()
  const [error, setError] = useState('')
  const [fallback, setFallback] = useState<BehavioralFeedback['questions']>()
  const [pending, setPending] = useState(false)
  const [deadline, setDeadline] = useState<number>()
  const [remaining, setRemaining] = useState(120)
  const start = useRef(Date.now())
  const request = useRef<AbortController | null>(null)
  const feedback = useLiveQuery(async () => (await db.attempts.where('problemId').equals(problem.id)
    .reverse().filter((attempt) => Boolean(attempt.behavioralFeedback)).first())?.behavioralFeedback, [problem.id])
  const answer = edited ?? draft ?? ''
  const count = answer.trim().split(/\s+/).filter(Boolean).length

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (deadline === undefined) return
    const update = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(next)
      if (next === 0) setDeadline(undefined)
    }
    update()
    const timer = window.setInterval(update, 250)
    return () => window.clearInterval(timer)
  }, [deadline])

  function edit(value: string) {
    setEdited(value)
    void db.drafts.put({ id: key, code: value }).catch(() => setError('The browser could not save your draft.'))
  }

  async function submit() {
    if (request.current || !answer.trim() || tutorState !== 'ready') return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError('')
    setFallback(undefined)
    const at = Date.now()
    try {
      const response = await apiRequest(problem.id, 'behavioral-feedback', { answer }, controller.signal)
      const behavioralFeedback: BehavioralFeedback | { fallback: true; questions: BehavioralFeedback['questions'] } = await response.json()
      if ('fallback' in behavioralFeedback) { setFallback(behavioralFeedback.questions); return }
      await recordAttempt({
        problemId: problem.id, action: 'submit', at, elapsed: at - start.current,
        outcome: behavioralFeedback.rating === 'strong' ? 'pass' : 'fail', behavioralFeedback,
      }, false)
      start.current = at
    } catch (error) {
      if (!controller.signal.aborted) setError(errorMessage(error))
    } finally {
      request.current = null
      setPending(false)
    }
  }

  return <main className="interior page-gutter behavioral-page" id="main" tabIndex={-1}>
    <div className="behavioral-links"><BackLink to="/track/behavioral">Behavioral prompts</BackLink><Link className="back-link" to="/stories">Story Bank</Link></div>
    <h1>{problem.title}</h1>
    <div className="behavioral-grid">
      <form className="glass-card behavioral-panel" onSubmit={(event) => { event.preventDefault(); void submit() }}>
        <div className="behavioral-heading"><h2>Your response</h2>
          <button className="secondary-button" type="button" onClick={() => {
            if (deadline !== undefined) { setDeadline(undefined); setRemaining(120) }
            else { setRemaining(120); setDeadline(Date.now() + duration) }
          }}><Clock3 size={15} />{deadline === undefined ? 'Start 2-minute timer' : 'Stop timer'}</button>
        </div>
        {deadline !== undefined && <p role="timer" aria-label="Response time remaining">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</p>}
        {remaining === 0 && <p role="status" className="bad">Time is up. Submit when you’re ready.</p>}
        <label className="sr-only" htmlFor="behavioral-answer">Your response</label>
        <textarea id="behavioral-answer" rows={12} value={answer} maxLength={limit} disabled={pending || draft === undefined}
          placeholder="Write your response in your own words…" onChange={(event) => edit(event.target.value)} />
        <div className="behavioral-heading"><span className="muted">{count} {count === 1 ? 'word' : 'words'}</span>
          <button className="primary-button" disabled={tutorState !== 'ready' || pending || !answer.trim()}><MessageCircle size={15} aria-hidden="true" />{pending ? 'Reviewing…' : 'Get feedback'}</button>
        </div>
        {error && <p role="alert" className="bad">{error}</p>}
      </form>
      <div className="behavioral-side">
        <section className="glass-card behavioral-panel">
          <h2>Prompt</h2><p>{problem.prompt}</p>
          <div className="competency-tags">{problem.competencies.map((tag) => <span key={tag}>{competencies[tag]}</span>)}</div>
        </section>
        <section className="glass-card behavioral-panel" aria-live="polite">
          <div className="behavioral-heading"><h2>Coach feedback</h2>{feedback && <strong className={feedback.rating === 'strong' ? 'good' : 'muted'}>{ratings[feedback.rating]}</strong>}</div>
          {tutorState === 'offline' && <p role="status">Tutor offline. You can keep writing and save your draft.</p>}
          {fallback ? <><p>Try these questions to refine your draft.</p><FeedbackQuestions questions={fallback} /></>
            : feedback ? <FeedbackQuestions questions={feedback.questions} /> : <p className="muted">Submit your response for feedback on structure, detail, impact, and length.</p>}
        </section>
      </div>
    </div>
  </main>
}

function FeedbackQuestions({ questions }: { questions: BehavioralFeedback['questions'] }) {
  return <dl className="feedback-questions">
    {(Object.keys(behavioralCriteria) as (keyof typeof behavioralCriteria)[]).map((key) =>
      <div key={key}><dt>{behavioralCriteria[key]}</dt><dd>{questions[key]}</dd></div>)}
  </dl>
}
