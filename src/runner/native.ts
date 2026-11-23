import type { NativeLanguage, RunResult } from '../../content/types'
import { apiRequest } from '../api'
import type { Runner } from './index'

interface NativeRequest {
  problemId: string
  code: string
  action: 'run' | 'submit'
}

function apiRunner(language: NativeLanguage): Runner<NativeRequest> {
  return {
    async run({ problemId, code, action }, signal): Promise<RunResult> {
      const response = await apiRequest(problemId, 'native', { language, code, action }, signal)
      return response.json()
    },
  }
}

export const nativeRunners = { java: apiRunner('java'), cpp: apiRunner('cpp') }
