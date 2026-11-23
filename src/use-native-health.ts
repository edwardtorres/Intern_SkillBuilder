import { useEffect, useState } from 'react'
import type { NativeLanguage } from '../content/types'

export type NativeAvailability = Record<NativeLanguage, boolean>
interface NativeHealth extends NativeAvailability { hints: Record<NativeLanguage, string> }
const unavailable: NativeHealth = {
  java: false, cpp: false,
  hints: {
    java: 'The local API could not check Java. Start Intern Prep and try again.',
    cpp: 'The local API could not check C++. Start Intern Prep and try again.',
  },
}

export function useNativeHealth(enabled = true) {
  const [availability, setAvailability] = useState<NativeHealth | undefined>()
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    async function refresh() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])
        const response = await fetch('/api/native/health', { signal })
        if (!response.ok) throw new Error('Native runner health unavailable')
        const health = await response.json()
        if (!controller.signal.aborted) setAvailability({
          java: health.java === true, cpp: health.cpp === true,
          hints: {
            java: typeof health.hints?.java === 'string' ? health.hints.java : unavailable.hints.java,
            cpp: typeof health.hints?.cpp === 'string' ? health.hints.cpp : unavailable.hints.cpp,
          },
        })
      } catch {
        if (!controller.signal.aborted) setAvailability(unavailable)
      }
    }
    void refresh()
    const timer = window.setInterval(refresh, 15000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [enabled])
  return { ...availability ?? unavailable, checking: enabled && !availability }
}
