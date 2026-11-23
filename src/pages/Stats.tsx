import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUpRight, CheckCircle2, Circle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { problems, tracks } from '../../content'
import { rubric } from '../../content/interview'
import type { TrackId } from '../../content/types'
import { db } from '../db'
import { practiceStats } from '../stats'
import { BackLink } from './Tracks'

const activeTracks = tracks.filter(({ id }) => problems.some(({ track }) => track === id))
const categories = Object.keys(rubric) as (keyof typeof rubric)[]
const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

export function StatsPage() {
  const [track, setTrack] = useState<TrackId>('dsa')
  const [category, setCategory] = useState<keyof typeof rubric>('problemSolving')
  const [unavailable, setUnavailable] = useState(false)
  const data = useLiveQuery(() => db.transaction('r',
    [db.attempts, db.activity, db.progress, db.interviews, db.stories, db.review], async () =>
      practiceStats(problems, await db.attempts.toArray(), await db.activity.toArray(), await db.progress.toArray(),
        await db.interviews.toArray(), await db.stories.toArray(), await db.review.toArray()))
    .catch(() => { setUnavailable(true); return undefined }), [])
  const percent = (value: number) => Math.round(value * 100) + '%'

  return <main id="main" tabIndex={-1} className="interior page-gutter stats-page">
    <BackLink />
    <h1>Stats<span>.</span></h1>
    {unavailable ? <p className="notice" role="alert">The browser could not load your practice data. Reload the page to try again.</p>
      : !data ? <p role="status">Loading practice data…</p> : <>
        <div className="stats-summary">
          <div className="glass-card stats-panel"><span>Current streak</span><strong>{data.current} {data.current === 1 ? 'day' : 'days'}</strong></div>
          <div className="glass-card stats-panel"><span>Best streak</span><strong>{data.best} {data.best === 1 ? 'day' : 'days'}</strong></div>
          <div className="glass-card stats-panel"><span>First solves in 30 days</span><strong>{data.trend.reduce((total, point) => total + point.solves, 0)}</strong></div>
        </div>
        {!data.hasPractice && <p className="notice">Your charts fill in as you practice, submit exercises, and use hints.</p>}
        <div className="stats-grid">
          <section className="glass-card stats-panel" aria-labelledby="mastery-stats">
            <h2 id="mastery-stats">Mastery over time</h2>
            <label className="stats-select">Track <select value={track} onChange={(event) => setTrack(event.target.value as TrackId)}>
              {activeTracks.map(({ id, title }) => <option value={id} key={id}>{title}</option>)}
            </select></label>
            <Chart title="Daily mastery percentage for the last 30 days" max={100} suffix="%" labels={data.trend.map(({ date }) => dateLabel.format(date))}
              values={data.trend.map(({ mastery }) => mastery[track] ?? 0)} />
            {data.hasLegacy && <p className="muted">Older records have solve dates. Their earlier hint levels and assistance dates are unavailable, so past mastery may be overstated.</p>}
          </section>
          <section className="glass-card stats-panel" aria-labelledby="solves-stats">
            <h2 id="solves-stats">First solves per day</h2>
            <Chart title="First solves for the last 30 days" bars labels={data.trend.map(({ date }) => dateLabel.format(date))}
              values={data.trend.map(({ solves }) => solves)} />
          </section>
          <section className="glass-card stats-panel" aria-labelledby="hint-stats">
            <h2 id="hint-stats">Hints used</h2>
            <dl className="stats-lines">
              {['Level 1 · Nudge', 'Level 2 · Pattern', 'Level 3 · Outline'].map((label, i) => <div key={label}><dt>{label}</dt><dd>{data.hints[i]}</dd></div>)}
            </dl>
            {data.hasLegacy && <p className="muted">Older counts show at least one use of each unlocked level.</p>}
          </section>
          <section className="glass-card stats-panel" aria-labelledby="rubric-stats">
            <h2 id="rubric-stats">Interview scores</h2>
            {data.rubricTrend.length ? <>
              <label className="stats-select">Rubric category <select value={category} onChange={(event) => setCategory(event.target.value as keyof typeof rubric)}>
                {categories.map((key) => <option value={key} key={key}>{rubric[key]}</option>)}
              </select></label>
              <Chart title={rubric[category] + ' scores in your last ten reviewed interviews'} max={4}
                labels={data.rubricTrend.map(({ startedAt }) => dateLabel.format(startedAt))}
                values={data.rubricTrend.map(({ feedback }) => feedback!.scores[category])} />
            </> : <p className="muted">Complete a reviewed interview to see your scores here.</p>}
            <Link className="back-link" to="/interview">Interview history <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </section>
          <section className="glass-card stats-panel" aria-labelledby="weak-stats">
            <h2 id="weak-stats">Weakest patterns</h2>
            {data.weakest.length ? <>
              <p className="muted">Ranked by failed submission rate and the share of practiced exercises where you used a hint.</p>
              <table className="stats-table"><thead><tr><th scope="col">Pattern</th><th scope="col">Failed</th><th scope="col">Used hints</th></tr></thead>
                <tbody>{data.weakest.slice(0, 8).map(({ tag, failureRate, hintRate, total }) => <tr key={tag}>
                  <th scope="row">{tag}</th><td>{total ? percent(failureRate) : '—'}</td><td>{percent(hintRate)}</td>
                </tr>)}</tbody></table>
            </> : <p className="muted">Missed submissions and hint use will reveal patterns to revisit.</p>}
            <h3>Practice next</h3>
            {data.recommended.length ? <ul className="stats-next">{data.recommended.map((problem) => <li key={problem.id}>
              <Link to={'/problem/' + problem.id}>{problem.title} <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </li>)}</ul> : <p className="muted">You’re caught up on the available exercises.</p>}
          </section>
          <section className="glass-card stats-panel" aria-labelledby="coverage-stats">
            <h2 id="coverage-stats">Behavioral coverage</h2>
            <p>{data.coverage.filter(({ count }) => count > 0).length} of {data.coverage.length} competencies covered</p>
            <dl className="stats-lines">
              {data.coverage.map(({ label, tag, count }) => <div key={tag}>
                <dt>{count ? <CheckCircle2 size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}{label}</dt>
                <dd>{count ? count + (count === 1 ? ' story' : ' stories') : 'No story'}</dd>
              </div>)}
            </dl>
            <Link className="back-link" to="/stories">Open Story Bank <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </section>
        </div>
      </>}
  </main>
}

function Chart({ title, values, labels, max = Math.max(1, ...values), suffix = '', bars = false }: {
  title: string; values: number[]; labels: string[]; max?: number; suffix?: string; bars?: boolean
}) {
  const width = 440, height = 122, baseline = height - 16, top = 11
  const start = 38, end = width - 11, span = end - start
  const parts = Math.max(1, values.length)
  const x = (i: number) => start + span * (i + 0.5) / parts
  const y = (value: number) => baseline - (baseline - top) * value / max
  return <div className="stats-chart">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={title}>
      <text x={1} y={top + 5}>{max}{suffix}</text>
      <text x={1} y={baseline + 5}>0</text>
      {[top, (top + baseline) / 2, baseline].map((line) => <line className="chart-grid" x1={start} x2={end} y1={line} y2={line} key={line} />)}
      {bars ? values.map((value, i) => value > 0 && <rect className="chart-bar" key={i}
        x={x(i) - span / parts * 0.32} width={span / parts * 0.64} y={y(value)} height={baseline - y(value)} rx={2} />)
        : <><polyline className="chart-line" points={values.map((value, i) => x(i) + ',' + y(value)).join(' ')} />
          {values.map((value, i) => (i === values.length - 1 || parts < 12) &&
            <circle className="chart-dot" cx={x(i)} cy={y(value)} r={3.5} key={i} />)}</>}
    </svg>
    <div className="chart-dates"><span>{labels[0]}</span><span>{labels[labels.length - 1]}</span></div>
    <details><summary>View chart data</summary>
      <table className="stats-table"><thead><tr><th scope="col">Date</th><th scope="col">Value</th></tr></thead>
        <tbody>{values.map((value, i) => <tr key={i}><th scope="row">{labels[i]}</th><td>{value}{suffix}</td></tr>)}</tbody></table>
    </details>
  </div>
}
