import type { NativeLanguage, RunResult } from '../../content/types'
import { apiRequest } from '../api'
import type { Runner } from './index'

interface JudgeRequest {
  problemId: string
  code: string
  action: 'run' | 'submit'
}

function judge0Runner(language: NativeLanguage): Runner<JudgeRequest> {
  return {
    async run({ problemId, code, action }, signal): Promise<RunResult> {
      const response = await apiRequest(problemId, 'judge', { language, code, action }, signal)
      return response.json()
    },
  }
}

export const judgeRunners = { java: judge0Runner('java'), cpp: judge0Runner('cpp') }
