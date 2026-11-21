import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'

const configFile = new URL('./.env', import.meta.url)
const defaultModel = 'gemini-3.1-flash-lite'

export interface TutorConfig {
  apiKey?: string
  model: string
}

export async function readServerSettings(file = configFile) {
  const content = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return ''
    throw error
  })
  return parseEnv(content)
}

export async function readTutorConfig(file = configFile): Promise<TutorConfig> {
  const settings = await readServerSettings(file)
  return {
    apiKey: settings.GEMINI_API_KEY?.trim(),
    model: settings.GEMINI_MODEL?.trim() || defaultModel,
  }
}
