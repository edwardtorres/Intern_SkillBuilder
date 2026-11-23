import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUpRight, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { problems } from '../../content'
import { db } from '../db'
import type { ReviewItem } from '../review'
import { BackLink } from './Tracks'

export function useReviewTime() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return now
}

function ReviewList({ title, items, due }: { title: string; items: ReviewItem[]; due: boolean }) {
  if (!items.length) return null
  return <section className="problem-list review-list" aria-label={title}>
    <div className="list-heading"><h2>{title}</h2></div>
    {items.map((item) => {
      const problem = problems.find(({ id }) => id === item.problemId)
      if (!problem) return null
      return <Link className="problem-row review-row" key={item.problemId} to={'/problem/' + item.problemId + (due ? '?review=1' : '')}>
        <Clock3 size={16} aria-hidden="true" />
        <span>{problem.title}<small>Review {item.step + 1} of 3 · {problem.difficulty}</small></span>
        <span>{due ? 'Due' : new Date(item.dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </Link>
    })}
  </section>
}

export function ReviewPage() {
  const now = useReviewTime()
  const items = useLiveQuery(() => db.review.orderBy('dueAt').toArray())
  const queue = (items ?? []).filter((item) => problems.some(({ id }) => id === item.problemId))
  const due = queue.filter((item) => item.dueAt <= now)
  const upcoming = queue.filter((item) => item.dueAt > now)

  return <main id="main" tabIndex={-1} className="interior page-gutter">
    <BackLink />
    <h1>Review Queue<span>.</span></h1>
    <p>Solve a due problem with zero hints and at most one failed submission to advance its review schedule.</p>
    {!items ? <p role="status">Loading your queue…</p> : !due.length && <section className="glass-card empty-state">
      <h2>{upcoming.length ? 'You’re caught up' : 'No reviews yet'}</h2>
      <p>{upcoming.length ? 'Your next reviews are listed below.' : 'A problem enters the queue after a level 2 hint, a reference reveal, or three failed submissions before the first solve.'}</p>
    </section>}
    <ReviewList title="Due now" items={due} due />
    <ReviewList title="Upcoming" items={upcoming} due={false} />
  </main>
}
