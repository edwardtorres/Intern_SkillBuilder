import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { competencies, missingCompetencies, starFields } from '../../content/behavioral'
import type { Competency, Story } from '../../content/behavioral'
import { db } from '../db'
import { BackLink } from './Tracks'

const fields = Object.keys(starFields) as (keyof Story['star'])[]
const tags = Object.keys(competencies) as Competency[]
const empty = { situation: '', task: '', action: '', result: '' }

export function StoriesPage() {
  const stories = useLiveQuery(() => db.stories.orderBy('updatedAt').reverse().toArray())
  const [editing, setEditing] = useState<Story | 'new'>()

  return <main id="main" tabIndex={-1} className="interior page-gutter">
    <BackLink to="/track/behavioral">Behavioral prompts</BackLink>
    <h1>Story Bank<span>.</span></h1>
    <p>Save real examples in Situation, Task, Action, and Result format. Tag the competencies each story demonstrates.</p>
    <section className="glass-card behavioral-panel story-bank">
      <div className="behavioral-heading"><h2>Your STAR stories</h2>
        {!editing && <button className="primary-button" onClick={() => setEditing('new')}>Add story</button>}
      </div>
      {!stories ? <p role="status">Loading stories…</p> : <>
        <p className="muted">Competencies covered by saved stories: {tags.length - missingCompetencies(stories).length} of {tags.length}</p>
        {editing && <StoryForm key={editing === 'new' ? 'new' : editing.id}
          story={editing === 'new' ? undefined : editing} close={() => setEditing(undefined)} />}
        {!editing && !stories.length && <p>Start with a project, a team decision, or a mistake you learned from.</p>}
        {stories.map((story) => <article className="story-row" key={story.id}>
          <div className="behavioral-heading"><h3>{story.title}</h3>
            <button className="secondary-button" onClick={() => setEditing(story)}>Edit story<span className="sr-only"> {story.title}</span></button>
          </div>
          <div className="competency-tags">{story.tags.map((tag) => <span key={tag}>{competencies[tag]}</span>)}</div>
          <details><summary>Read story</summary><dl className="feedback-questions">{fields.map((field) =>
            <div key={field}><dt>{starFields[field]}</dt><dd className="interview-saved-notes">{story.star[field]}</dd></div>)}</dl></details>
        </article>)}
      </>}
    </section>
  </main>
}

function StoryForm({ story, close }: { story?: Story; close(): void }) {
  const [title, setTitle] = useState(story?.title ?? '')
  const [star, setStar] = useState(story?.star ?? empty)
  const [selected, setSelected] = useState<Competency[]>(story?.tags ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    if (busy || !title.trim() || !selected.length || fields.some((field) => !star[field].trim())) return
    setBusy(true)
    try {
      await db.stories.put({ id: story?.id ?? crypto.randomUUID(), title: title.trim(), star, tags: selected, updatedAt: Date.now() })
      close()
    } catch {
      setError('The browser could not save your story.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="story-form" onSubmit={(event) => { event.preventDefault(); void save() }}>
    <label>Story title<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <div className="star-fields">{fields.map((field) => <label key={field}>{starFields[field]}
      <textarea required maxLength={1800} rows={3} value={star[field]} onChange={(event) => setStar({ ...star, [field]: event.target.value })} />
    </label>)}</div>
    <fieldset className="story-tags"><legend>Competencies</legend>{tags.map((tag) => <label key={tag}>
      <input type="checkbox" checked={selected.includes(tag)} onChange={(event) => setSelected((previous) =>
        event.target.checked ? [...previous, tag] : previous.filter((item) => item !== tag))} />{competencies[tag]}
    </label>)}</fieldset>
    {error && <p role="alert" className="bad">{error}</p>}
    <div className="button-row"><button className="secondary-button" type="button" onClick={close}>Cancel</button>
      <button className="primary-button" disabled={busy || !selected.length}>Save story</button></div>
  </form>
}
