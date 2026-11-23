import { ApiError, GoogleGenAI } from '@google/genai'
import type { TutorConfig } from './tutor-config.ts'

export const offlineMessage = 'Tutor offline. Check your Gemini key and model in server/.env, then restart the API. Built-in hints still work.'

export function tutorStatus(config: TutorConfig, warn = console.warn) {
  let status: 'checking' | 'ready' | 'offline' = config.apiKey ? 'checking' : 'offline'
  const checked = (async () => {
    if (!config.apiKey) {
      warn('Tutor offline: GEMINI_API_KEY is missing in server/.env.')
      return
    }
    try {
      const ai = new GoogleGenAI({ apiKey: config.apiKey, vertexai: false })
      const model = await ai.models.get({ model: config.model, config: { abortSignal: AbortSignal.timeout(6500) } })
      if (!model.supportedActions?.includes('generateContent')) {
        warn('Tutor offline: configured GEMINI_MODEL does not support content generation. Check server/.env.')
        status = 'offline'
        return
      }
      status = 'ready'
    } catch (error) {
      const code = error instanceof ApiError ? error.status : undefined
      status = 'offline'
      warn(code === 400 || code === 404
        ? 'Tutor offline: Gemini rejected GEMINI_MODEL or the API key. Check server/.env.'
        : 'Tutor offline: could not verify Gemini access. Check your API key and connection, then restart.')
    }
  })()
  return { state: () => status, checked }
}
