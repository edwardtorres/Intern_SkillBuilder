import { competencies } from '../content/behavioral.ts'
import type { Competency, Story } from '../content/behavioral.ts'
import type { InterviewSession } from '../content/interview.ts'
import type { Problem, TrackId } from '../content/types.ts'
import { blankProgress, mastery, streak } from './db.ts'
import type { Attempt, PracticeEvent, Progress } from './db.ts'
import type { ReviewItem } from './review.ts'

const day = (at: number | Date) => new Date(at).toLocaleDateString('en-CA')

function dayOffset(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function practiceStats(
  catalog: Problem[], attempts: Attempt[], activity: PracticeEvent[], progress: Progress[],
  interviews: InterviewSession[], stories: Story[], review: ReviewItem[], now = new Date(),
) {
  const days = Array.from({ length: 30 }, (_, i) => dayOffset(now, i - 29))
  const scores = new Map(progress.map((score) => [score.problemId, score]))
  const history = new Map<string, Progress>()
  const passing = attempts.filter(({ outcome, action }) => action === 'submit' && outcome === 'pass')
    .sort((a, b) => a.at - b.at)
  const events = [...activity].sort((a, b) => a.at - b.at)
  const first = new Map<string, number>()
  for (const attempt of passing) if (!first.has(attempt.problemId)) first.set(attempt.problemId, attempt.at)
  const solves = new Map<string, number>()
  for (const at of first.values()) solves.set(day(at), (solves.get(day(at)) ?? 0) + 1)

  const byTrack = new Map<TrackId, Problem[]>()
  for (const problem of catalog) {
    const list = byTrack.get(problem.track) ?? []
    list.push(problem)
    byTrack.set(problem.track, list)
  }
  let solution = 0, event = 0
  const trend = days.map((date, index) => {
    const cutoff = index === days.length - 1 ? now.getTime() + 1 : dayOffset(date, 1).getTime()
    while (passing[solution]?.at < cutoff) {
      const { problemId } = passing[solution++]
      const previous = history.get(problemId) ?? blankProgress(problemId)
      history.set(problemId, { ...previous, solved: true })
    }
    while (events[event]?.at < cutoff) {
      const item = events[event++]
      const previous = history.get(item.problemId) ?? blankProgress(item.problemId)
      if (item.type !== 'assisted' && item.level > previous.hintLevel) previous.hintLevel = item.level
      if (item.type === 'assisted' || (item.type === 'baseline' && item.assisted)) previous.assisted = true
      history.set(item.problemId, previous)
    }
    const masteryByTrack = Object.fromEntries([...byTrack].map(([id, list]) =>
      [id, mastery(list, index === days.length - 1 ? scores : history)])) as Partial<Record<TrackId, number>>
    return { date, label: day(date), solves: solves.get(day(date)) ?? 0, mastery: masteryByTrack }
  })

  const practiced = [...new Set(attempts.map(({ at }) => day(at)))].sort()
  let best = 0, run = 0
  for (let i = 0; i < practiced.length; i++) {
    const [year, month, date] = practiced[i].split('-').map(Number)
    const yesterday = day(new Date(year, month - 1, date - 1))
    run = practiced[i - 1] === yesterday ? run + 1 : 1
    best = Math.max(best, run)
  }
  const hints = [0, 0, 0]
  const hinted = new Set<string>()
  for (const item of events) {
    if (item.type === 'hint') hints[item.level - 1]++
    if (item.type === 'baseline') for (let i = 0; i < item.level; i++) hints[i]++
    if (item.type !== 'assisted' && item.level > 0) hinted.add(item.problemId)
  }
  const submissions = new Map<string, { total: number; failures: number }>()
  for (const attempt of attempts) {
    if (attempt.action !== 'submit' || attempt.outcome === 'error') continue
    const tally = submissions.get(attempt.problemId) ?? { total: 0, failures: 0 }
    tally.total++
    if (attempt.outcome === 'fail') tally.failures++
    submissions.set(attempt.problemId, tally)
  }
  const patterns = new Map<string, { tag: string; total: number; failures: number; touched: number; hints: number }>()
  for (const problem of catalog) {
    const counts = submissions.get(problem.id)
    const hint = hinted.has(problem.id)
    if (!counts && !hint) continue
    const value = patterns.get(problem.pattern) ?? { tag: problem.pattern, total: 0, failures: 0, touched: 0, hints: 0 }
    value.total += counts?.total ?? 0
    value.failures += counts?.failures ?? 0
    value.touched++
    if (hint) value.hints++
    patterns.set(problem.pattern, value)
  }
  const weakest = [...patterns.values()].map((value) => {
    const failureRate = value.total ? value.failures / value.total : 0
    const hintRate = value.hints / value.touched
    return { ...value, failureRate, hintRate, score: (failureRate + hintRate) / 2 }
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score || b.total - a.total || a.tag.localeCompare(b.tag))
  const weakness = new Map(weakest.map(({ tag, score }) => [tag, score]))
  const due = new Set(review.filter(({ dueAt }) => dueAt <= now.getTime()).map(({ problemId }) => problemId))
  const recommended = [...catalog].filter((problem) => (problem.type !== 'code' || !problem.nativeOnly) &&
    (!scores.get(problem.id)?.solved || due.has(problem.id))).sort((a, b) =>
    Number(due.has(b.id)) - Number(due.has(a.id)) ||
    (weakness.get(b.pattern) ?? 0) - (weakness.get(a.pattern) ?? 0) ||
    Number(a.difficulty === 'Medium') - Number(b.difficulty === 'Medium')).slice(0, 3)
  const coverage = (Object.keys(competencies) as Competency[]).map((tag) => ({
    tag, label: competencies[tag], count: stories.filter((story) => story.tags.includes(tag)).length,
  }))
  const rubricTrend = interviews.filter((session) => session.feedback).sort((a, b) =>
    (a.endedAt ?? a.startedAt) - (b.endedAt ?? b.startedAt)).slice(-10)
  return {
    trend, current: streak(attempts, now), best, hints, weakest, recommended, coverage, rubricTrend,
    hasPractice: attempts.length > 0 || activity.length > 0 || progress.some(({ solved }) => solved),
    hasLegacy: events.some(({ type }) => type === 'baseline'),
  }
}
