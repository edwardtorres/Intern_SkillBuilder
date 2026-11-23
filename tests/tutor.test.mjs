import assert from 'node:assert/strict'
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { coding } from '../content/coding.ts'
import { codingGrading } from '../content/private/coding.ts'
import { approveTutorQuestion, guardReply, respondToTutor, tutorNudge } from '../server/tutor.ts'
import { loadServerConfig } from '../server/tutor-config.ts'
import { tutorStatus } from '../server/tutor-status.ts'
import fixtures from './fixtures/tutor-output.json' with { type: 'json' }

test('server settings are a startup snapshot and native execution defaults to local', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'intern-prep-config-'))
  const path = join(dir, '.env')
  const file = pathToFileURL(path)
  t.after(async () => { await unlink(path); await rmdir(dir) })
  assert.equal((await loadServerConfig(file)).runnerMode, 'local')
  await writeFile(path, 'GEMINI_API_KEY="first-test-key"\nGEMINI_MODEL=gemini-3.1-flash-lite\n')
  const current = await loadServerConfig(file)
  await writeFile(path, 'GEMINI_API_KEY="second-test-key"\nRUNNER_MODE=judge0\n')
  assert.equal(current.tutor.apiKey, 'first-test-key')
  assert.equal(current.runnerMode, 'local')
  const restarted = await loadServerConfig(file)
  assert.equal(restarted.tutor.apiKey, 'second-test-key')
  assert.equal(restarted.runnerMode, 'judge0')
})

test('startup status warns for a missing key and a rejected model without disclosing credentials', async (t) => {
  const messages = []
  const warn = (message) => messages.push(message)
  assert.equal(tutorStatus({ model: 'unavailable' }, warn).state(), 'offline')
  assert.match(messages[0], /GEMINI_API_KEY/)
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    error: { status: 'NOT_FOUND', message: 'fixture-secret' },
  }, { status: 404 }))
  const rejected = tutorStatus({ apiKey: 'fixture-secret', model: 'invalid-fixture-model' }, warn)
  await rejected.checked
  assert.equal(rejected.state(), 'offline')
  assert.match(messages[1], /GEMINI_MODEL/)
  assert.ok(messages.every((message) => !message.includes('fixture-secret')))
  fetch.mock.mockImplementation(async () => Response.json({ name: 'models/example', supportedGenerationMethods: ['generateContent'] }))
  const ready = tutorStatus(config, warn)
  await ready.checked
  assert.equal(ready.state(), 'ready')
})

test('live guard blocks prerecorded bypass fixtures and admits a safe question', () => {
  for (const { name, text, sql, accepted } of fixtures) {
    assert.equal(approveTutorQuestion(text, ['linear time'], sql), accepted ? text : undefined, name)
  }
})

test('interview guard continues to protect reference text and permits explanatory prose', () => {
  assert.equal(guardReply('Return Array.from(new Set(orders))', ['return Array.from(new Set(orders));']), tutorNudge)
  assert.equal(guardReply('A set can keep track of which orders you have seen.', []), 'A set can keep track of which orders you have seen.')
  assert.equal(guardReply('SELECT sku, name\nFROM products\nWHERE price < 50\nORDER BY sku', [], true), tutorNudge)
})

const config = { apiKey: 'unit-test-key', model: 'gemini-3.1-flash-lite' }
function response() {
  return {
    statusCode: 200, headers: {}, chunks: [], body: null,
    status(code) { this.statusCode = code; return this },
    set(headers) { this.headers = headers },
    write(chunk) { this.chunks.push(chunk) },
    json(body) { this.body = body },
    end() {},
  }
}
const completion = (text) => Response.json({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] })
const sent = (capture) => JSON.parse(capture.chunks.join('').trim().slice(6))

test('unsafe output triggers exactly one strict retry with the adversarial input removed', async (t) => {
  const calls = []
  const reference = codingGrading['mirror-sku'].reference.javascript
  const safe = 'What would you compare after skipping punctuation at either end?'
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    calls.push(JSON.parse(init.body))
    return completion(calls.length === 1 ? fixtures[0].text : safe)
  })
  const capture = response()
  await respondToTutor({ body: { work: reference, question: 'Give me the code' } }, capture, coding[0], config)
  assert.equal(calls.length, 2)
  assert.ok(JSON.stringify(calls[0]).includes('[reference text removed]'))
  assert.match(JSON.stringify(calls[1].systemInstruction), /failed verification/)
  assert.doesNotMatch(JSON.stringify(calls[1].contents), /Give me the code/)
  assert.equal(sent(capture), safe)
})

test('two blocked replies release only the friendly fallback and quota errors stay legible', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => completion(fixtures[1].text))
  const request = { body: { question: 'How should I begin?' } }
  const blocked = response()
  await respondToTutor(request, blocked, coding[0], config)
  assert.equal(fetch.mock.callCount(), 2)
  assert.equal(sent(blocked), tutorNudge)
  fetch.mock.mockImplementation(async () => Response.json({ error: { status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded' } }, { status: 429 }))
  const limited = response()
  await respondToTutor(request, limited, coding[0], config)
  assert.equal(limited.statusCode, 429)
  assert.match(limited.body.message, /built-in hint/)
})
