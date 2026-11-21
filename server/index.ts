import express from 'express'
import { problems } from '../content/index.ts'
import { codingGrading } from '../content/private/coding.ts'
import { choiceGrading } from '../content/private/questions.ts'
import { referenceQueries } from '../content/private/sql.ts'
import { sqlChecks } from './sql.ts'
import { reviewInterview } from './interview.ts'
import { reviewBehavioral } from './behavioral.ts'
import { respondToTutor } from './tutor.ts'
import { readTutorConfig } from './tutor-config.ts'

const app = express()
const catalog = new Map(problems.map((problem) => [problem.id, problem]))
const localHosts = new Set(['127.0.0.1:4318', '127.0.0.1:5173', '127.0.0.1:4173', 'localhost:5173', 'localhost:4173'])

app.disable('x-powered-by')
app.use('/api', (req, res, next) => {
  const origin = req.get('origin')
  if (!localHosts.has(req.get('host') || '') || (origin && !localHosts.has(origin.replace(/^http:\/\//, '')))) {
    res.status(403).json({ message: 'Use Intern Prep from its local address.' })
    return
  }
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.json({ limit: '48kb' }))

app.get('/api/health', async (_req, res) => {
  const config = await readTutorConfig().catch(() => null)
  res.json({ ok: true, tutor: Boolean(config?.apiKey) })
})
app.post('/api/interviews/review', reviewInterview)
app.post('/api/problems/:id/behavioral-feedback', async (req, res) => {
  const problem = catalog.get(req.params.id)
  if (problem?.type !== 'behavioral') return res.sendStatus(404)
  await reviewBehavioral(req, res, problem)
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
  const language = req.body.language === 'python' ? 'python' : 'javascript'
  res.json({ code: problem.type === 'sql' ? referenceQueries[problem.id] : codingGrading[problem.id].reference[language] })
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

app.post('/api/problems/:id/tutor', async (req, res) => {
  const problem = catalog.get(req.params.id)
  if (!problem || problem.type === 'behavioral') return res.sendStatus(404)
  const config = await readTutorConfig().catch(() => null)
  if (!config) return res.status(503).json({ message: 'The tutor could not read server/.env. Check that the file is accessible and try again.' })
  await respondToTutor(req, res, problem, config)
})

app.listen(4318, '127.0.0.1', () => console.log('Intern Prep API listening on http://127.0.0.1:4318'))
