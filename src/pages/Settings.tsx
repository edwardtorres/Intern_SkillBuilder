import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from './Tracks'
import { db, defaultSettings, resetProgress } from '../db'
import type { Settings as SettingsRecord } from '../db'
import type { Language } from '../../content/types'
import { backupLimit, exportBackup, importBackup, parseBackup } from '../backup'
import type { Backup } from '../backup'

export function SettingsPage() {
  const settings = useLiveQuery(() => db.settings.get('default'), [], defaultSettings) ?? defaultSettings
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [backup, setBackup] = useState<Backup>()
  const [backupError, setBackupError] = useState('')
  const [backupBusy, setBackupBusy] = useState(false)
  const [reading, setReading] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const cancelImport = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (backup) cancelImport.current?.focus() }, [backup])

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

  async function download() {
    setBackupBusy(true)
    setBackupError('')
    setMessage('')
    try {
      const snapshot = await exportBackup()
      const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'intern-prep-' + snapshot.exportedAt.slice(0, 10) + '.json'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Backup downloaded.')
    } catch { setBackupError('The browser could not export your backup.') }
    finally { setBackupBusy(false) }
  }

  async function selectFile(file?: File) {
    if (!file) return
    setBackup(undefined)
    setBackupError('')
    setMessage('')
    setReading(true)
    try {
      if (file.size > backupLimit) throw new Error('Choose an Intern Prep backup under 25 MiB.')
      setBackup(parseBackup(await file.text()))
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : 'The browser could not read this backup.')
    } finally { setReading(false) }
  }

  function cancel() {
    setBackup(undefined)
    picker.current?.focus()
  }

  async function restore() {
    if (!backup || backupBusy) return
    setBackupBusy(true)
    setBackupError('')
    try {
      await importBackup(backup)
      setBackup(undefined)
      setMessage('Backup restored to this browser.')
    } catch { setBackupError('The browser could not restore this backup. Your existing data is still saved.') }
    finally { setBackupBusy(false) }
  }

  return (
    <main id="main" tabIndex={-1} className="interior page-gutter settings-page">
      <BackLink />
      <h1>Settings<span>.</span></h1>
      <div className="glass-card settings">
        <label><span>Default language</span><select value={settings.language} onChange={(event) => void change({ language: event.target.value as Language })}><option value="javascript">JavaScript</option><option value="python">Python</option></select></label>
        <label><span>Default interview timer</span><select value={settings.timer} onChange={(event) => void change({ timer: event.target.value === '45' ? 45 : 30 })}><option value={30}>30 minutes</option><option value={45}>45 minutes</option></select></label>
        <section className="settings-backup" aria-labelledby="backup-heading">
          <h2 id="backup-heading">Backup and restore</h2>
          <p>Download your progress, drafts, conversations, reviews, interviews, and stories as a JSON file.</p>
          <div className="backup-controls">
            <button className="secondary-button" onClick={() => void download()} disabled={backupBusy || reading || Boolean(backup)}>Export backup</button>
            <label htmlFor="backup-file">Import a backup
              <input id="backup-file" ref={picker} type="file" accept="application/json,.json" disabled={backupBusy || reading}
                onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void selectFile(file) }} />
            </label>
          </div>
          {reading && <p role="status">Validating backup…</p>}
          {backup && <section className="backup-confirm" aria-labelledby="backup-confirm-title" onKeyDown={(event) => {
            if (event.key === 'Escape' && !backupBusy) cancel()
          }}>
            <h3 id="backup-confirm-title">Restore this backup?</h3>
            <p>This replaces the data in this browser with the backup from {new Date(backup.exportedAt).toLocaleDateString()}.
              The file contains {backup.tables.attempts.length} attempts and {backup.tables.stories.length} stories.</p>
            <div className="button-row">
              <button ref={cancelImport} type="button" className="secondary-button" onClick={cancel} disabled={backupBusy}>Cancel</button>
              <button type="button" className="primary-button" onClick={() => void restore()} disabled={backupBusy}>{backupBusy ? 'Restoring…' : 'Replace with backup'}</button>
            </div>
          </section>}
          {backupError && <p className="bad" role="alert">{backupError}</p>}
        </section>
        <div className="settings-reset">
          <div><strong>Reset progress</strong><p>Clear your practice progress, drafts, chats, review queue, and interviews from this browser.</p></div>
          {confirming
            ? <div className="button-row"><button className="secondary-button" onClick={() => setConfirming(false)} disabled={busy}>Cancel</button><button className="primary-button" onClick={() => void reset()} disabled={busy}>Clear history</button></div>
            : <button className="secondary-button" disabled={backupBusy || Boolean(backup)} onClick={() => setConfirming(true)}>Reset progress</button>}
        </div>
        {message && <p className="notice" role="status">{message}</p>}
      </div>
    </main>
  )
}
