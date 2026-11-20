import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from './Tracks'
import { db, defaultSettings, resetProgress } from '../db'
import type { Settings as SettingsRecord } from '../db'
import type { Language } from '../../content/types'

export function SettingsPage() {
  const settings = useLiveQuery(() => db.settings.get('default'), [], defaultSettings) ?? defaultSettings
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function change(update: Partial<SettingsRecord>) {
    try {
      await db.transaction('rw', db.settings, async () => {
        const current = await db.settings.get('default') ?? defaultSettings
        await db.settings.put({ ...current, ...update })
      })
      setMessage('Settings saved.')
    } catch {
      setMessage('The browser could not save your settings.')
    }
  }

  async function reset() {
    setBusy(true)
    try {
      await resetProgress()
      setConfirming(false)
      setMessage('Practice history cleared.')
    } catch {
      setMessage('The browser could not clear your practice history.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main id="main" className="interior page-gutter">
      <BackLink />
      <h1>Settings<span>.</span></h1>
      <div className="glass-card settings">
        <label><span>Default language</span><select value={settings.language} onChange={(event) => void change({ language: event.target.value as Language })}><option value="javascript">JavaScript</option><option value="python">Python</option></select></label>
        <label><span>Interview timer <small>For the upcoming Interview Mode</small></span><select value={settings.timer} onChange={(event) => void change({ timer: event.target.value === '45' ? 45 : 30 })}><option value={30}>30 minutes</option><option value={45}>45 minutes</option></select></label>
        <div className="settings-reset">
          <div><strong>Reset progress</strong><p>Clear your attempts, mastery, drafts, and chats from this browser.</p></div>
          {confirming
            ? <div className="button-row"><button className="secondary-button" onClick={() => setConfirming(false)} disabled={busy}>Cancel</button><button className="primary-button" onClick={() => void reset()} disabled={busy}>Clear history</button></div>
            : <button className="secondary-button" onClick={() => setConfirming(true)}>Reset progress</button>}
        </div>
        {message && <p className="notice" role="status">{message}</p>}
      </div>
    </main>
  )
}

const previews = {
  review: ['Review Queue', 'Revisit challenging problems after 1, 3, and 7 days.'],
  interview: ['Interview Mode', 'Practice with a 30- or 45-minute timer, think-aloud notes, and a post-interview rubric.'],
  stats: ['Stats', 'See your time spent, attempts, and mastery across practice sessions.'],
} as const

export function UpcomingPage({ page }: { page: keyof typeof previews }) {
  const [title, details] = previews[page]
  return <main id="main" className="interior page-gutter">
    <BackLink /><h1>{title}<span>.</span></h1>
    <section className="glass-card empty-state"><h2>Coming soon</h2><p>{details}</p></section>
  </main>
}
