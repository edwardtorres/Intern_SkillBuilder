import type { Runner } from './index'
import SqlWorker from './sql.worker?worker'
import type { SqlRequest } from './sql.worker'

export const sqlRunner: Runner<SqlRequest> = {
  run(request, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason)
      const worker = new SqlWorker()
      let timer = window.setTimeout(() => {
        cleanUp()
        resolve({ cases: [], error: 'The SQLite runtime did not start. Try again.', runtimeUnavailable: true })
      }, 25_000)

      function cleanUp() {
        window.clearTimeout(timer)
        signal?.removeEventListener('abort', abort)
        worker.terminate()
      }
      function abort() {
        cleanUp()
        reject(signal?.reason)
      }
      worker.onmessage = ({ data }) => {
        if (data.type === 'ready') {
          window.clearTimeout(timer)
          timer = window.setTimeout(() => {
            cleanUp()
            resolve({ cases: [], error: 'Execution stopped after 3 seconds. Check joins or recursive CTEs.' })
          }, 3000)
        } else if (data.type === 'result') {
          cleanUp()
          resolve(data.result)
        }
      }
      worker.onerror = () => {
        cleanUp()
        resolve({ cases: [], error: 'The SQLite worker stopped unexpectedly.', runtimeUnavailable: true })
      }
      signal?.addEventListener('abort', abort, { once: true })
      worker.postMessage(request)
    })
  },
}
