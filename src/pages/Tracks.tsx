import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ArrowUpRight, Check, Circle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { problems, tracks } from '../../content'
import type { Difficulty } from '../../content/types'
import { TrackIcon } from '../components/TrackIcon'
import { GitTerminal } from '../components/GitTerminal'
import { db, mastery } from '../db'

export function BackLink({ to = '/', children = 'All tracks' }: { to?: string; children?: string }) {
  return <Link className="back-link" to={to}><ArrowLeft size={16} aria-hidden="true" />{children}</Link>
}

export function MissingPage() {
  return <main id="main" tabIndex={-1} className="interior page-gutter"><BackLink /><h1>Page not found.</h1><p>Choose a track to return to practice.</p></main>
}

export function TrackPage() {
  const { trackId } = useParams()
  const track = tracks.find(({ id }) => id === trackId)
  return track ? <TrackDetails key={track.id} track={track} /> : <MissingPage />
}

function TrackDetails({ track }: { track: (typeof tracks)[number] }) {
  const [filter, setFilter] = useState<Difficulty | 'All'>('All')
  const progress = useLiveQuery(() => db.progress.toArray(), [], [])
  const scores = new Map(progress.map((score) => [score.problemId, score]))
  const collection = problems.filter(({ track: id }) => id === track.id)
  const rows = filter === 'All' ? collection : collection.filter(({ difficulty }) => difficulty === filter)
  const percent = mastery(collection, scores)
  const solved = collection.filter(({ id }) => scores.get(id)?.solved).length
  return (
    <main id="main" tabIndex={-1} className="interior page-gutter">
      <BackLink />
      <div className="track-hero">
        <div>
          <div className="eyebrow"><TrackIcon track={track.id} size={17} /> SKILL TRACK</div>
          <h1>{track.title}<span>.</span></h1>
          <p>{track.description}</p>
        </div>
        {collection.length > 0 && <div className="track-meter">
          <span>Mastery</span><strong>{percent}%</strong>
          <progress max={100} value={percent} aria-label="Mastery">{percent}%</progress>
          <span>{solved} of {collection.length} {track.id === 'behavioral' ? 'rated strong' : 'solved'}</span>
        </div>}
      </div>
      {track.id === 'git' && <GitTerminal />}
      {collection.length > 0 ? (
        <section className="problem-list" aria-labelledby="practice-title">
          <div className="list-heading">
            <h2 id="practice-title">{track.id === 'behavioral' ? 'Practice prompts' : 'Practice problems'}</h2>
            {track.id === 'behavioral' && <Link className="secondary-button" to="/stories">Story Bank <ArrowUpRight size={15} /></Link>}
            <div className="filters" aria-label="Difficulty filter">
              {(['All', 'Easy', 'Medium'] as const).map((option) => <button type="button" aria-pressed={filter === option} onClick={() => setFilter(option)} key={option}>{option}</button>)}
            </div>
          </div>
          {rows.map((item) => <Link to={'/problem/' + item.id} className="problem-row" key={item.id}>
            {scores.get(item.id)?.solved
              ? <Check size={17} aria-label="Solved" />
              : <Circle size={13} aria-label="Unsolved" />}
            <span>{item.title}<small>{item.pattern}</small></span>
            <span className={'difficulty ' + item.difficulty.toLowerCase()}>{item.difficulty}</span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>)}
        </section>
      ) : <section className="glass-card empty-state"><h2>Coming soon</h2><p>This track is planned for a later release.</p><BackLink /></section>}
    </main>
  )
}
