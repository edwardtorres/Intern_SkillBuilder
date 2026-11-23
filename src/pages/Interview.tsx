import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUpRight, Clock3, Send } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { problems, tracks } from '../../content'
import { rubric } from '../../content/interview'
import type { InterviewSession } from '../../content/interview'
import { db, defaultSettings } from '../db'
import { workSummary } from '../grade-work'
import { endInterview, reviewFinishedInterview, saveInterviewExercise, startInterview } from '../interview'
import { BackLink, MissingPage } from './Tracks'
import { Workspace } from './Workspace'
import { useNativeHealth } from '../use-native-health'

function trackLabel(track: InterviewSession['track']) {
  return track === 'mock' ? 'Mock interview' : tracks.find(({ id }) => id === track)?.title ?? 'Interview'
}

function clock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

export function InterviewPage() {
  const navigate = useNavigate()
  const sessions = useLiveQuery(() => db.interviews.orderBy('startedAt').reverse().toArray(), [], [])
  const settings = useLiveQuery(async () => await db.settings.get('default') ?? defaultSettings)
  const [track, setTrack] = useState<InterviewSession['track']>('mock')
  const [duration, setDuration] = useState<InterviewSession['minutes']>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const availability = useNativeHealth(track === 'oop')
  const minutes = duration ?? settings?.timer ?? 30
  const active = sessions.find(({ endedAt, deadlineAt }) => !endedAt && deadlineAt > Date.now())
  const activeTracks = tracks.filter(({ id }) => problems.some(({ track }) => track === id))

  async function begin() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const id = await startInterview(track, minutes, settings?.language ?? defaultSettings.language, availability)
      navigate('/interview/' + id)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The interview could not start.')
    } finally {
      setBusy(false)
    }
  }

  return <main id="main" tabIndex={-1} className="interior page-gutter">
    <BackLink />
    <h1>Interview Mode<span>.</span></h1>
    <section className="glass-card interview-setup" aria-labelledby="interview-setup">
      <h2 id="interview-setup">{active ? 'Interview in progress' : 'Set up an interview'}</h2>
      {active ? <Link className="primary-button" to={'/interview/' + active.id}>Resume interview</Link> : <>
        <p>Pick one exercise by track, or take a mock with one unsolved easy and one unsolved medium DSA exercise.</p>
        <form onSubmit={(event) => { event.preventDefault(); void begin() }}>
          <label>Track<select value={track} onChange={(event) => setTrack(event.target.value as InterviewSession['track'])}>
            <option value="mock">Mock interview</option>
            {activeTracks.map(({ id, title }) => <option value={id} key={id}>{title}</option>)}
          </select></label>
          <label>Timer<select value={minutes} onChange={(event) => setDuration(event.target.value === '45' ? 45 : 30)}>
            <option value={30}>30 minutes</option><option value={45}>45 minutes</option>
          </select></label>
          <button className="primary-button" type="submit" disabled={busy || !settings}>Start interview</button>
        </form>
        {error && <p role="alert" className="bad">{error}</p>}
      </>}
    </section>
    <section className="problem-list review-list" aria-labelledby="interview-history">
      <div className="list-heading"><h2 id="interview-history">Interview history</h2></div>
      {sessions.length === 0 && <p>Your sessions will appear here.</p>}
      {sessions.map((session) => <Link className="problem-row interview-history-row" key={session.id} to={'/interview/' + session.id}>
        <Clock3 size={17} aria-hidden="true" />
        <span>{trackLabel(session.track)}<small>{new Date(session.startedAt).toLocaleDateString()} · {session.minutes} min timer</small></span>
        <span>{session.feedback ? 'Reviewed' : session.endedAt ? 'Review pending' : session.deadlineAt <= Date.now() ? 'Time expired' : 'In progress'}</span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </Link>)}
    </section>
  </main>
}

export function InterviewSessionPage() {
  const { sessionId } = useParams()
  const session = useLiveQuery(async () => sessionId ? await db.interviews.get(sessionId) ?? null : null, [sessionId])
  if (session === undefined) return <main id="main" tabIndex={-1} className="interior page-gutter"><p role="status">Loading interview…</p></main>
  if (session === null) return <MissingPage />
  return <InterviewSessionView session={session} key={session.id} />
}

function InterviewSessionView({ session }: { session: InterviewSession }) {
  const [selected, setSelected] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [finishing, setFinishing] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [error, setError] = useState('')
  const requested = useRef(false)
  const remaining = session.deadlineAt - now
  const expired = remaining <= 0

  useEffect(() => {
    if (session.endedAt) return
    const update = () => setNow(Date.now())
    const interval = window.setInterval(update, 500)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [session.endedAt])

  useEffect(() => {
    if (expired && !session.endedAt) void endInterview(session.id).catch(() => setError('The browser could not finish the interview.'))
  }, [expired, session.endedAt, session.id])

  useEffect(() => {
    if (!session.endedAt || session.feedback || requested.current) return
    requested.current = true
    void getReview()
  }, [session])

  async function finish() {
    setFinishing(true)
    setError('')
    try {
      await endInterview(session.id)
    } catch {
      setError('The browser could not finish the interview.')
    } finally {
      setFinishing(false)
    }
  }

  async function getReview() {
    setReviewing(true)
    setError('')
    try {
      await reviewFinishedInterview(session)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The interview could not be reviewed.')
    } finally {
      setReviewing(false)
    }
  }

  const exercise = session.exercises[selected]
  const problem = problems.find(({ id }) => id === exercise?.problemId)
  if (!problem) return <MissingPage />

  if (session.endedAt) return <main id="main" tabIndex={-1} className="interior page-gutter">
    <BackLink to="/interview">Interview history</BackLink>
    <h1>Interview review<span>.</span></h1>
    <p>{trackLabel(session.track)} · {clock(session.endedAt - session.startedAt)} of {session.minutes}:00 used</p>
    <section className="glass-card interview-setup">
      <h2>Submitted work</h2>
      <ul className="interview-exercises">
        {session.exercises.map((work) => {
          const exercise = problems.find(({ id }) => id === work.problemId)
          return <li key={work.problemId}>
            <strong>{exercise?.title ?? work.problemId}</strong>
            <p>{work.graded ? workSummary(work.result, work.choiceResult) : 'Results pending.'}</p>
            {exercise && 'options' in exercise && work.selection !== undefined && <p>Selected answer: {exercise.options[work.selection]}</p>}
            {work.notes && <details><summary>Think out loud notes</summary><p className="interview-saved-notes">{work.notes}</p></details>}
            {work.work && <details><summary>Submitted work</summary><pre>{work.work}</pre></details>}
          </li>
        })}
      </ul>
    </section>
    <section className="glass-card interview-setup" aria-labelledby="interview-feedback">
      <h2 id="interview-feedback">AI feedback</h2>
      {session.feedback ? <>
        <dl className="interview-rubric">
          {Object.entries(rubric).map(([key, label]) => <div key={key}>
            <dt>{label}</dt><dd>{session.feedback!.scores[key as keyof typeof rubric]} / 4</dd>
          </div>)}
        </dl>
        <p>{session.feedback.summary}</p>
        <h3>What to improve</h3>
        <ul className="interview-improvements">{session.feedback.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul>
      </> : reviewing || !error ? <p role="status">Checking your work and preparing the interview review…</p> : <>
        <p role="alert" className="bad">{error}</p>
        <button className="secondary-button" onClick={() => void getReview()}>Retry AI review</button>
      </>}
    </section>
  </main>

  return <main id="main" tabIndex={-1} className="interview-session page-gutter">
    <div className="interview-bar">
      <div><h1>{trackLabel(session.track)}</h1>
        <span className="interview-clock" role="timer" aria-label="Time remaining"><Clock3 size={16} aria-hidden="true" /> {clock(remaining)}</span>
      </div>
      <button className="primary-button" disabled={finishing || expired} onClick={() => void finish()}><Send size={15} />Submit interview</button>
      {remaining <= 5 * 60_000 && !expired && <p role="status">Five minutes or less. Leave a moment to explain your approach.</p>}
    </div>
    {error && <p className="workspace-error" role="alert">{error} {expired && <button className="text-button" onClick={() => void finish()}>Finish interview</button>}</p>}
    {expired ? <p role="status">Time is up. Saving your interview…</p> : <>
      <nav className="interview-navigation" aria-label="Interview exercises">
        {session.exercises.map(({ problemId }, index) => {
          const item = problems.find(({ id }) => id === problemId)
          return <button key={problemId} className="secondary-button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
            {item?.title ?? problemId} · {item?.difficulty}
          </button>
        })}
      </nav>
      <Workspace key={exercise.problemId} problem={problem} defaultLanguage={exercise.language}
        interview={{ exercise, save: (change) => saveInterviewExercise(session.id, exercise.problemId, change) }} />
    </>}
  </main>
}
