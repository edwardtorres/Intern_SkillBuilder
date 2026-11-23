import { useEffect, useState } from 'react'

export type TutorState = 'checking' | 'ready' | 'offline'

export function useTutorState() {
  const [state, setState] = useState<TutorState>('checking')
  useEffect(() => {
    const control = new AbortController()
    let retry: number | undefined
    async function load() {
      try {
        const signal = AbortSignal.any([control.signal, AbortSignal.timeout(5000)])
        const response = await fetch('/api/health', { signal })
        if (!response.ok) throw new Error('Tutor status unavailable')
        const health = await response.json()
        if (control.signal.aborted) return
        if (health.tutorState === 'checking') retry = window.setTimeout(load, 750)
        else setState(health.tutor === true ? 'ready' : 'offline')
      } catch { if (!control.signal.aborted) setState('offline') }
    }
    void load()
    return () => { control.abort(); window.clearTimeout(retry) }
  }, [])
  return state
}
