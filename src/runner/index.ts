import type { Language, RunResult, TestCase } from '../../content/types'
import frameScript from './frame.js?raw'
import workerSource from './runtime.js?raw'
import pythonSource from './python.js?raw'

type RunnerCase = TestCase & { hidden?: boolean }

interface RunRequest {
  code: string
  entry: string
  tests: RunnerCase[]
}

export interface Runner<Request = RunRequest> {
  run(request: Request, signal?: AbortSignal): Promise<RunResult>
}

function workerRunner(language: Language): Runner {
  return {
    run(request, signal) {
      return new Promise((resolve, reject) => {
        if (signal?.aborted) {
          reject(signal.reason)
          return
        }
        if (!/^[a-zA-Z_$][\w$]*$/.test(request.entry)) {
          reject(new Error('Invalid exercise entry point.'))
          return
        }
        const frame = document.createElement('iframe')
        frame.hidden = true
        frame.setAttribute('sandbox', 'allow-scripts')
        frame.setAttribute('title', 'Isolated code runner')
        const pythonBase = language === 'python' ? new URL('/pyodide/', location.origin).href : ''
        const csp = "default-src 'none'; worker-src blob:; script-src 'unsafe-inline' 'unsafe-eval' " + pythonBase
          + "; connect-src " + (pythonBase || "'none'")
        frame.srcdoc = '<meta http-equiv="Content-Security-Policy" content="' + csp + '"><script>' + frameScript + '</script>'
        const channel = new MessageChannel()
        const watchdog = window.setTimeout(() => {
          cleanUp()
          reject(new Error('The code runner did not respond. Try again.'))
        }, 30_000)
        const abort = () => {
          cleanUp()
          reject(signal?.reason)
        }
        function cleanUp() {
          clearTimeout(watchdog)
          signal?.removeEventListener('abort', abort)
          channel.port1.close()
          frame.remove()
        }
        channel.port1.onmessage = ({ data }) => {
          cleanUp()
          resolve(data)
        }
        frame.onload = () => frame.contentWindow?.postMessage({
          runtime: pythonBase ? pythonSource + '\n' + workerSource : workerSource,
          work: { ...request, pythonBase },
        }, '*', [channel.port2])
        signal?.addEventListener('abort', abort, { once: true })
        document.body.append(frame)
      })
    },
  }
}

export const runners: Record<Language, Runner> = {
  javascript: workerRunner('javascript'),
  python: workerRunner('python'),
}
