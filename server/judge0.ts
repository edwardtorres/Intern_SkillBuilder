import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import type { CodingProblem, NativeLanguage, RunResult } from '../content/types.ts'
import { nativeHidden } from '../content/private/native.ts'
import { buildNativeHarness, gradeNativeOutput } from './native-harness.ts'
import { readServerSettings } from './tutor-config.ts'

type LanguageIds = Partial<Record<NativeLanguage, number>>
interface Judge0Config { url: string; token?: string }
interface Judge0Result { status?: { id?: number }; stdout?: string; stderr?: string; compile_output?: string }

export async function readJudge0Config(): Promise<Judge0Config | undefined> {
  const settings = await readServerSettings()
  if (!settings.JUDGE0_URL?.trim()) return
  const url = new URL(settings.JUDGE0_URL.trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid JUDGE0_URL')
  }
  return { url: url.toString().replace(/\/+$/, ''), token: settings.JUDGE0_AUTH_TOKEN?.trim() }
}

export function createJudge0(config: Judge0Config, request: typeof fetch = fetch, pollInterval = 700) {
  async function json(path: string, signal: AbortSignal, body?: object) {
    const headers = new Headers()
    if (config.token) headers.set('X-Auth-Token', config.token)
    if (body) headers.set('Content-Type', 'application/json')
    const response = await request(config.url + path, {
      headers, signal, redirect: 'error', method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!response.ok) throw new Error('Judge0 returned HTTP ' + response.status)
    return response.json()
  }

  return {
    async languages(signal?: AbortSignal): Promise<LanguageIds> {
      const timeout = AbortSignal.timeout(3000)
      const health = signal ? AbortSignal.any([signal, timeout]) : timeout
      const [languages, workers]: [unknown, unknown] = await Promise.all([json('/languages', health), json('/workers', health)])
      if (!Array.isArray(languages) || !Array.isArray(workers) ||
        !workers.some((worker) => typeof worker?.available === 'number' && worker.available > (worker.paused ?? 0))) return {}
      const names = languages.filter((language) => Number.isInteger(language?.id) && typeof language.name === 'string')
      const java = names.find((language) => /^Java \(/.test(language.name))
      const cpp = names.filter((language) => /^C\+\+ \(GCC /.test(language.name))
        .sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }))[0]
      return { java: java?.id, cpp: cpp?.id }
    },
    async submit(language: NativeLanguage, id: number, source: string, signal: AbortSignal): Promise<Judge0Result> {
      const { token } = await json('/submissions?base64_encoded=true&wait=false', signal, {
        source_code: Buffer.from(source).toString('base64'), language_id: id,
        cpu_time_limit: 3, wall_time_limit: 6, memory_limit: 256000, max_file_size: 512, enable_network: false,
        ...(language === 'cpp' ? { compiler_options: '-std=c++17' } : {}),
      })
      if (typeof token !== 'string' || !/^[a-zA-Z\d-]{1,100}$/.test(token)) throw new Error('Judge0 returned an invalid submission token')
      const path = '/submissions/' + token + '?base64_encoded=true&fields=status,stdout,stderr,compile_output'
      for (;;) {
        const result: Judge0Result = await json(path, signal)
        if (result.status?.id === 1 || result.status?.id === 2) {
          await delay(pollInterval, undefined, { signal })
          continue
        }
        if (!Number.isInteger(result.status?.id)) throw new Error('Judge0 returned an invalid submission status')
        return result
      }
    },
  }
}

export async function judge0Health(config = readJudge0Config()): Promise<Record<NativeLanguage, boolean>> {
  const ids = await config.then<LanguageIds>((settings) => settings ? createJudge0(settings).languages() : {}).catch((): LanguageIds => ({}))
  return { java: Boolean(ids.java), cpp: Boolean(ids.cpp) }
}

const decode = (value?: string) => typeof value === 'string' ? Buffer.from(value, 'base64').toString('utf8') : ''
const unready = (): RunResult => ({ cases: [], runtimeUnavailable: true, error: 'Judge0 is unavailable for this language. Check server/.env and the Judge0 workers.' })

export async function runNative(
  problem: CodingProblem, language: NativeLanguage, code: string, action: 'run' | 'submit', signal: AbortSignal,
  client?: ReturnType<typeof createJudge0>,
): Promise<RunResult> {
  try {
    const config = client ? undefined : await readJudge0Config()
    const judge = client ?? (config && createJudge0(config))
    if (!judge) return unready()
    const id = (await judge.languages(signal))[language]
    if (id === undefined) return unready()
    const cases = [...problem.visible, ...(action === 'submit' ? nativeHidden(problem.id).map((test) => ({ ...test, hidden: true })) : [])]
    const marker = 'INTERN_PREP_' + randomUUID()
    const source = buildNativeHarness(problem, language, code, cases, marker)
    const result = await judge.submit(language, id, source, signal)
    switch (result.status?.id) {
      case 3: return gradeNativeOutput(decode(result.stdout), cases, marker)
      case 5: return { cases: [], error: 'Execution timed out. Check for an infinite loop or a slow approach.' }
      case 6: return { cases: [], error: decode(result.compile_output).trim().slice(0, 1800) || 'Compilation failed.' }
      case 13:
      case 14: return unready()
      default: return { cases: [], error: decode(result.stderr).trim().slice(0, 1800) || 'The program stopped before finishing.' }
    }
  } catch {
    return signal.aborted
      ? { cases: [], runtimeUnavailable: true, error: 'Judge0 did not finish in time. Check the workers and try again.' }
      : unready()
  }
}
