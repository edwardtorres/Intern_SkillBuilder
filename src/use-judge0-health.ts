import { useEffect, useState } from 'react'
import type { NativeLanguage } from '../content/types'

export type Judge0Availability = Record<NativeLanguage, boolean>
const unavailable: Judge0Availability = { java: false, cpp: false }

export function useJudge0Health(enabled = true) {
  const [availability, setAvailability] = useState(unavailable)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    async function refresh() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])
        const response = await fetch('/api/judge0/health', { signal })
        if (!response.ok) throw new Error('Judge0 health unavailable')
        const health = await response.json()
        if (!controller.signal.aborted) setAvailability({ java: health.java === true, cpp: health.cpp === true })
      } catch {
        if (!controller.signal.aborted) setAvailability(unavailable)
      }
    }
    void refresh()
    const timer = window.setInterval(refresh, 15000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [enabled])
  return availability
}
