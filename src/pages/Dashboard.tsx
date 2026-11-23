import type { CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { problems, tracks } from '../../content'
import { competencies, missingCompetencies } from '../../content/behavioral'
import { db, mastery, streak } from '../db'
import { CircleArrow } from '../components/Shell'
import { TrackIcon } from '../components/TrackIcon'

const active = tracks.filter(({ id }) => problems.some((problem) => problem.track === id))
const upcoming = tracks.filter((track) => !active.includes(track))

export function Dashboard() {
  const progress = useLiveQuery(() => db.progress.toArray(), [], [])
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], [])
  const stories = useLiveQuery(() => db.stories.toArray())
  const gaps = stories && missingCompetencies(stories)
  const scores = new Map(progress.map((entry) => [entry.problemId, entry]))
  const solved = problems.filter(({ id }) => scores.get(id)?.solved).length
  const recent = [...attempts].reverse().map(({ problemId }) => problems.find(({ id }) => problemId === id)).find((item) => item && !scores.get(item.id)?.solved)
  const next = recent ?? problems.find(({ id }) => !scores.get(id)?.solved) ?? problems[0]
  const days = streak(attempts)

  return (
    <main id="main" tabIndex={-1} className="dashboard">
      <section className="dashboard-hero page-gutter" aria-labelledby="dashboard-title">
        <div className="hero-head">
          <div className="hero-title">
            <div className="eyebrow"><span className="status-dot accent-dot" /> SOFTWARE INTERVIEW PRACTICE</div>
            <h1 id="dashboard-title">Interview<br />practice<span>.</span></h1>
          </div>
          <aside className="hero-summary" aria-label="Practice overview">
            <p>Build the technical skills you’ll need for your next internship interview.</p>
            <dl className="overview">
              <div><dt>Problems solved</dt><dd>{solved} / {problems.length}<span className="status-dot" /></dd></div>
              <div><dt>Practice streak</dt><dd>{days} {days === 1 ? 'day' : 'days'}<span className="status-dot" /></dd></div>
            </dl>
            <Link className="start-card" to={'/problem/' + next.id}>
              <span><span className="start-caption">{solved === problems.length ? 'REVISIT A PROBLEM' : recent ? 'PICK UP WHERE YOU LEFT OFF' : solved ? 'NEXT PROBLEM' : 'START PRACTICING'}</span>{next.title}</span>
              <CircleArrow />
            </Link>
          </aside>
        </div>
        <section className="skill-section" aria-labelledby="skills-title">
          <div className="skill-heading">
            <h2 id="skills-title">Skill tracks</h2><span>{active.length} available</span>
          </div>
          <div className="skill-stack">
            {active.map((track) => {
              const collection = problems.filter(({ track: id }) => id === track.id)
              const percent = mastery(collection, scores)
              return (
                <Link className="skill-card" key={track.id} to={'/track/' + track.id}
                  style={{ '--mastery': percent + '%' } as CSSProperties}
                  aria-label={track.title + ', ' + percent + '% mastery'}>
                  <span className="skill-icon"><TrackIcon track={track.id} size={24} /></span>
                  <span className="skill-title">{track.title}<small>{collection.length} {track.id === 'behavioral' ? 'prompts' : track.id === 'dsa' ? 'challenges' : track.id === 'sql' || track.id === 'oop' ? 'exercises' : 'questions'}</small></span>
                  <span className="skill-score"><strong>{percent}</strong>%</span>
                  <ArrowRight size={19} className="skill-arrow" aria-hidden="true" />
                </Link>
              )
            })}
          </div>
        </section>
        <section className="glass-card behavioral-panel dashboard-stories" aria-labelledby="stories-title">
          <div className="behavioral-heading">
            <h2 id="stories-title">Story Bank</h2>
            <Link className="secondary-button" to="/stories">Open Story Bank <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          {gaps && (gaps.length
            ? <><p className="muted">Competencies without a saved story</p><div className="competency-tags">{gaps.map((tag) => <span key={tag}>{competencies[tag]}</span>)}</div></>
            : <p>All competencies have a saved story.</p>)}
        </section>
      </section>
      <hr className="section-divider" />
      <section className="upcoming page-gutter" aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">Coming soon</h2>
        <div className="upcoming-grid">
          {upcoming.map((track) => <Link to={'/track/' + track.id} key={track.id}>
            <TrackIcon track={track.id} /><span>{track.title}</span><ArrowUpRight size={18} aria-hidden="true" />
          </Link>)}
        </div>
      </section>
    </main>
  )
}
