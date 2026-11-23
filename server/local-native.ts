import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { access, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, delimiter, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CodingProblem, NativeLanguage, RunResult } from '../content/types.ts'
import type { Runner } from '../src/runner/index.ts'
import { nativeHidden } from '../content/private/native.ts'
import { buildNativeHarness, gradeNativeOutput } from './native-harness.ts'

const windows = process.platform === 'win32'
const suffix = windows ? '.exe' : ''
const outputLimit = 64 * 1024
const toolEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(path|systemroot|windir|systemdrive|temp|tmp|tmpdir|lang|lc_all)$/i.test(key)))
const toolPathKey = Object.keys(toolEnv).find((key) => key.toLowerCase() === 'path') ?? 'PATH'

interface Captured { code: number | null; stdout: string; stderr: string; stopped?: 'time' | 'output' | 'abort' | 'spawn' }
interface Tools { javac?: string; java?: string; cpp?: string }
type Settings = Record<string, string | undefined>

export interface NativeWork {
  problem: CodingProblem
  language: NativeLanguage
  code: string
  action: 'run' | 'submit'
}

export interface NativeHealth {
  java: boolean
  cpp: boolean
  hints: Record<NativeLanguage, string>
}

export const nativeInstallHints = {
  java: 'Install a JDK with javac and java, then restart the API.',
  cpp: process.platform === 'darwin' ? 'Install Xcode Command Line Tools, then restart the API.'
    : 'Install g++ or clang++ with C++17 support, then restart the API.',
}

async function executable(file: string) {
  if (!isAbsolute(file)) return
  try {
    await access(file, constants.X_OK)
    return file
  } catch { return undefined }
}

async function discover(name: string) {
  if (isAbsolute(name)) return executable(name)
  for (const folder of (toolEnv[toolPathKey] ?? '').split(delimiter)) {
    const path = await executable(join(folder.replace(/^"|"$/g, ''), name + suffix))
    if (path) return path
  }
}

async function windowsJdkBins() {
  if (!windows) return []
  const matches: string[] = []
  for (const root of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
    matches.push(join(root!, 'Android', 'Android Studio', 'jbr', 'bin'))
    for (const vendor of ['Java', 'Eclipse Adoptium', 'Microsoft', 'Android/openjdk', 'Android/jdk']) {
      const base = join(root!, vendor)
      const entries = await readdir(base, { withFileTypes: true }).catch(() => [])
      matches.push(...entries.filter((entry) => entry.isDirectory()).map(({ name }) => join(base, name, 'bin')))
    }
  }
  return matches
}

async function inTemp<T>(run: (folder: string) => Promise<T>): Promise<T> {
  const root = await realpath(tmpdir())
  const local = await mkdtemp(join(root, 'intern-prep-'))
  try {
    return await run(local)
  } finally {
    const target = await realpath(local).catch(() => '')
    if (dirname(target) === root && basename(target).startsWith('intern-prep-')) {
      await rm(target, { recursive: true, maxRetries: 5, retryDelay: 100 })
    }
  }
}

let launcher: Promise<string | undefined> | undefined

function windowsLauncher() {
  return launcher ??= (async () => {
    const system = process.env.SystemRoot ?? process.env.WINDIR
    if (!system) return
    const compiler = await executable(join(system, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'))
      ?? await executable(join(system, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'))
    if (!compiler) return
    return inTemp(async (folder) => {
      const target = join(folder, 'windows-runner.exe')
      const source = fileURLToPath(new URL('./windows-runner.cs', import.meta.url))
      const compiled = await capture(compiler, ['/nologo', '/optimize+', '/out:' + target, source], folder, 10_000)
      if (compiled.code !== 0) throw new Error(compiled.stderr || compiled.stdout || 'Could not build the Windows native launcher.')
      // Copy the small tool to an app-owned temp file for this API process.
      // The compiled bytes are materialized inside each run’s disposable folder.
      const { readFile } = await import('node:fs/promises')
      return (await readFile(target)).toString('base64')
    })
  })()
}

function capture(command: string, args: string[], cwd: string, timeout: number, signal?: AbortSignal, pathPrefix?: string) {
  return new Promise<Captured>((resolve) => {
    if (signal?.aborted) { resolve({ code: null, stdout: '', stderr: '', stopped: 'abort' }); return }
    const child = spawn(command, args, {
      cwd, windowsHide: true, detached: !windows, stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...toolEnv, [toolPathKey]: pathPrefix ? pathPrefix + delimiter + (toolEnv[toolPathKey] ?? '') : toolEnv[toolPathKey],
        TEMP: cwd, TMP: cwd, TMPDIR: cwd,
      },
    })
    const stdout: Buffer[] = [], stderr: Buffer[] = []
    let size = 0
    let stopped: Captured['stopped']
    const kill = () => {
      if (!child.pid) return
      try {
        if (windows) child.kill()
        else process.kill(-child.pid, 'SIGKILL')
      } catch { /* The process group has already exited. */ }
    }
    const stop = (reason: Captured['stopped']) => {
      if (!stopped) { stopped = reason; kill() }
    }
    const timer = setTimeout(() => stop('time'), timeout)
    const abort = () => stop('abort')
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
    function collect(value: Buffer, destination: Buffer[]) {
      if (stopped) return
      const available = outputLimit - size
      destination.push(value.subarray(0, available))
      size += value.length
      if (size > outputLimit) stop('output')
    }
    child.stdout?.on('data', (value) => collect(value, stdout))
    child.stderr?.on('data', (value) => collect(value, stderr))
    child.once('error', (error) => { stopped = 'spawn'; stderr.push(Buffer.from(error.message)) })
    child.once('exit', () => { if (!windows) kill() })
    child.once('close', (code) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      resolve({ code, stopped, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') })
    })
  })
}

export class LocalNativeRunner implements Runner<NativeWork> {
  readonly tools: Tools
  private readonly windowsJob?: string

  constructor(tools: Tools, windowsJob?: string) {
    this.tools = tools
    this.windowsJob = windowsJob
  }

  static async detect(settings: Settings = {}) {
    const tool = (value: string | undefined, command: string) => discover(value || command)
    let [javac, java, cpp] = await Promise.all([
      tool(settings.JAVAC_PATH || process.env.JAVAC_PATH, 'javac'),
      tool(settings.JAVA_PATH || process.env.JAVA_PATH, 'java'),
      tool(settings.CXX || process.env.CXX, 'g++').then((value) => value ?? discover('clang++')),
    ])
    if ((!javac || !java) && !settings.JAVAC_PATH && !settings.JAVA_PATH && !process.env.JAVAC_PATH && !process.env.JAVA_PATH) {
      const locations = [...(process.env.JAVA_HOME ? [join(process.env.JAVA_HOME, 'bin')] : []), ...await windowsJdkBins()]
      for (const bin of locations) {
        const tools = await Promise.all([executable(join(bin, 'javac' + suffix)), executable(join(bin, 'java' + suffix))])
        if (tools[0] && tools[1]) { [javac, java] = tools; break }
      }
    }
    const job = windows && (cpp || (javac && java)) ? await windowsLauncher().catch(() => undefined) : undefined
    return new LocalNativeRunner({ javac, java, cpp }, job)
  }

  health(): NativeHealth {
    return {
      java: Boolean((!windows || this.windowsJob) && this.tools.javac && this.tools.java),
      cpp: Boolean((!windows || this.windowsJob) && this.tools.cpp),
      hints: windows && !this.windowsJob && (this.tools.java || this.tools.cpp)
        ? { java: 'The Windows process launcher is unavailable.', cpp: 'The Windows process launcher is unavailable.' }
        : nativeInstallHints,
    }
  }

  async run({ problem, language, code, action }: NativeWork, signal?: AbortSignal): Promise<RunResult> {
    if (!this.health()[language]) return { cases: [], runtimeUnavailable: true, error: this.health().hints[language] }
    const cases = [...problem.visible, ...(action === 'submit' ? nativeHidden(problem.id).map((test) => ({ ...test, hidden: true })) : [])]
    const marker = 'INTERN_PREP_' + randomUUID()
    const source = buildNativeHarness(problem, language, code, cases, marker)
    try {
      return await inTemp(async (folder) => {
        const job = this.windowsJob ? join(folder, 'launcher.exe') : undefined
        if (job) await writeFile(job, Buffer.from(this.windowsJob!, 'base64'))
        const launch = (command: string, args: string[], time: number, pathPrefix?: string) =>
          capture(job ?? command, job ? [command, ...args] : args, folder, time, signal, pathPrefix)
        const java = language === 'java'
        const input = java ? 'Main.java' : 'main.cpp'
        const output = join(folder, 'solution' + suffix)
        await writeFile(join(folder, input), source)
        const compiler = java ? this.tools.javac! : this.tools.cpp!
        const compiled = await launch(compiler, java ? ['-encoding', 'UTF-8', input] : ['-std=c++17', input, '-o', output], 10_000, dirname(compiler))
        if (compiled.code !== 0 || compiled.stopped) return failure(compiled, 'Compilation')
        const result = await launch(java ? this.tools.java! : output, java ? ['-cp', folder, 'Main'] : [], 3000, dirname(compiler))
        if (result.code !== 0 || result.stopped) return failure(result, 'Execution')
        return gradeNativeOutput(result.stdout, cases, marker)
      })
    } catch {
      return { cases: [], runtimeUnavailable: true, error: 'The local runner could not prepare or clean up a temporary directory.' }
    }
  }
}

function failure(result: Captured, stage: string): RunResult {
  switch (result.stopped) {
    case 'time': return { cases: [], error: stage + ' timed out.' }
    case 'output': return { cases: [], error: stage + ' exceeded the 64 KiB output limit.' }
    case 'abort': return { cases: [], runtimeUnavailable: true, error: stage + ' was canceled.' }
    case 'spawn': return { cases: [], runtimeUnavailable: true, error: stage + ' could not start. Check your local toolchain.' }
  }
  if (result.code === 125 && result.stderr.startsWith('Native launcher:')) {
    return { cases: [], runtimeUnavailable: true, error: 'Windows could not start this run in a process job.' }
  }
  return { cases: [], error: (result.stderr || result.stdout).trim().slice(0, 1800) || stage + ' failed.' }
}
