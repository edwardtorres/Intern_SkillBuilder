import express from 'express'
import { problems } from '../content/index.ts'
import { codingGrading } from '../content/private/coding.ts'
import { nativeReferences } from '../content/private/native.ts'
import { isNativeLanguage } from '../content/native.ts'
import { createJudge0, judge0Config, judge0Health, runNative } from './judge0.ts'
import { LocalNativeRunner } from './local-native.ts'
import { choiceGrading } from '../content/private/questions.ts'
import { referenceQueries } from '../content/private/sql.ts'
import { sqlChecks } from './sql.ts'
import { reviewInterview } from './interview.ts'
import { reviewBehavioral } from './behavioral.ts'
import { respondToTutor } from './tutor.ts'
import { loadServerConfig } from './tutor-config.ts'
import type { ServerConfig } from './tutor-config.ts'
import { offlineMessage, tutorStatus } from './tutor-status.ts'

const catalog = new Map(problems.map((problem) => [problem.id, problem]))
const localHosts = new Set(['127.0.0.1:4318', '127.0.0.1:5173', '127.0.0.1:4173', 'localhost:5173', 'localhost:4173'])
const localOrigins = new Set([...localHosts].filter((host) => !host.endsWith(':4318')).map((host) => 'http://' + host))
export const isLocalApiRequest = (host: string, origin: string) => localHosts.has(host) && localOrigins.has(origin)

export async function createApp(config: ServerConfig) {
  const app = express()
  const tutor = tutorStatus(config.tutor)
  const local = config.runnerMode === 'local' ? await LocalNativeRunner.detect(config.settings) : undefined
  let remote: ReturnType<typeof createJudge0> | undefined
  if (config.runnerMode === 'judge0') {
    try {
      const settings = judge0Config(config.settings)
      if (settings) remote = createJudge0(settings)
    } catch { console.warn('Judge0 is offline. Check JUDGE0_URL in server/.env.') }
  }

  const tutorReady: express.RequestHandler = (_req, res, next) => {
    if (tutor.state() !== 'ready') {
      res.status(503).json({ message: tutor.state() === 'checking' ? 'The tutor is checking its connection. Try again in a moment.' : offlineMessage })
      return
    }
    next()
  }
  app.disable('x-powered-by')
  app.use('/api', (req, res, next) => {
    const origin = req.get('origin') ?? ''
    if (!isLocalApiRequest(req.get('host') ?? '', origin)) {
      res.status(403).json({ message: 'Use Intern Prep from its local address.' })
      return
    }
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use(express.json({ limit: '48kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, tutor: tutor.state() === 'ready', tutorState: tutor.state() })
  })
  app.get('/api/native/health', async (_req, res) => {
    const hint = 'Check the optional Judge0 URL and workers.'
    res.json(local ? local.health() : { ...await judge0Health(remote), hints: { java: hint, cpp: hint } })
  })

  app.post('/api/problems/:id/native', async (req, res) => {
    const problem = catalog.get(req.params.id)
    if (problem?.type !== 'code') return res.sendStatus(404)
    const { language, code, action } = req.body ?? {}
    if (!isNativeLanguage(language) || !problem.native?.[language] ||
      typeof code !== 'string' || !code.trim() || code.length > 18_000 || (action !== 'run' && action !== 'submit')) {
      return res.status(400).json({ message: 'Select a supported language and enter between 1 and 18,000 characters of code.' })
    }
    const controller = new AbortController()
    res.once('close', () => controller.abort())
    const result = local ? await local.run({ problem, language, code, action }, controller.signal)
      : await runNative(problem, language, code, action, AbortSignal.any([controller.signal, AbortSignal.timeout(45_000)]), remote)
    if (!controller.signal.aborted) res.json(result)
  })
  app.post('/api/interviews/review', tutorReady, (req, res) => reviewInterview(req, res, config.tutor))
  app.post('/api/problems/:id/behavioral-feedback', tutorReady, async (req, res) => {
    if (typeof req.params.id !== 'string') return res.sendStatus(404)
    const problem = catalog.get(req.params.id)
    if (problem?.type !== 'behavioral') return res.sendStatus(404)
    await reviewBehavioral(req, res, problem, config.tutor)
  })

  app.get('/api/problems/:id/hidden', (req, res) => {
    const data = Object.hasOwn(codingGrading, req.params.id) ? codingGrading[req.params.id] : undefined
    if (!data) return res.sendStatus(404)
    res.json({ cases: data.hidden })
  })

  app.get('/api/problems/:id/sql-checks', async (req, res) => {
    if (catalog.get(req.params.id)?.type !== 'sql') return res.sendStatus(404)
    res.json({ cases: await sqlChecks(req.params.id) })
  })

  app.post('/api/problems/:id/reference', (req, res) => {
    const problem = catalog.get(req.params.id)
    if (problem?.type !== 'code' && problem?.type !== 'sql') return res.sendStatus(404)
    // This is a local practice app. IndexedDB owns the learner’s attempt history.
    if (!Number.isInteger(req.body?.failures) || req.body.failures < 3) {
      return res.status(403).json({ message: 'The reference unlocks after three failed submissions.' })
    }
    const language = req.body.language
    const code = problem.type === 'sql' ? referenceQueries[problem.id]
      : isNativeLanguage(language) ? nativeReferences[language][problem.id]
      : codingGrading[problem.id]?.reference[language === 'python' ? 'python' : 'javascript']
    if (!code) return res.sendStatus(404)
    res.json({ code })
  })

  app.post('/api/problems/:id/answer', (req, res) => {
    const problem = catalog.get(req.params.id)
    if (!problem || (problem.type !== 'choice' && problem.type !== 'bug')) return res.sendStatus(404)
    const index: unknown = req.body?.choice
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= problem.options.length) {
      return res.status(400).json({ message: 'Select an answer first.' })
    }
    const [correct, explanation] = choiceGrading[problem.id]
    res.json({ passed: index === correct, explanation: index === correct ? explanation : 'Try again. What requirement should your choice satisfy?' })
  })

  app.post('/api/problems/:id/tutor', tutorReady, async (req, res) => {
    if (typeof req.params.id !== 'string') return res.sendStatus(404)
    const problem = catalog.get(req.params.id)
    if (!problem || problem.type === 'behavioral') return res.sendStatus(404)
    await respondToTutor(req, res, problem, config.tutor)
  })

  return app
}

export const apiHost = '127.0.0.1'
if (import.meta.main) {
  const config = await loadServerConfig().catch(() => {
    console.warn('Could not read server/.env. The API will start with local defaults.')
    return { tutor: { model: 'gemini-3.1-flash-lite' }, settings: {}, runnerMode: 'local' } satisfies ServerConfig
  })
  const app = await createApp(config)
  app.listen(4318, apiHost, () => console.log('Intern Prep API listening on http://127.0.0.1:4318'))
}
