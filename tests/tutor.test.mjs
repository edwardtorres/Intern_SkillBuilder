import assert from 'node:assert/strict'
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { coding } from '../content/coding.ts'
import { codingGrading } from '../content/private/coding.ts'
import { guardReply, respondToTutor } from '../server/tutor.ts'
import { readTutorConfig } from '../server/tutor-config.ts'

test('the tutor reads the current local configuration instead of caching the startup values', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'intern-prep-config-'))
  const file = pathToFileURL(join(dir, '.env'))
  t.after(async () => {
    await unlink(file).catch((error) => { if (error.code !== 'ENOENT') throw error })
    await rmdir(dir)
  })
  assert.equal((await readTutorConfig(file)).apiKey, undefined)
  await writeFile(file, 'GEMINI_API_KEY="first-test-key"\nGEMINI_MODEL=gemini-4-hydrogen\n')
  assert.deepEqual(await readTutorConfig(file), testConfig('gemini-4-hydrogen', 'first-test-key'))
  await writeFile(file, 'GEMINI_API_KEY="second-test-key" # rotated\n')
  assert.deepEqual(await readTutorConfig(file), testConfig('gemini-3.1-flash-lite', 'second-test-key'))
})

test('the output guard removes code fences and inline code', () => {
  const fence = String.fromCharCode(96).repeat(3)
  const tick = String.fromCharCode(96)
  assert.equal(guardReply('What changes?\n' + fence + 'js\nline1\nline2\nline3\nline4\n' + fence, []), 'What changes?')
  assert.equal(guardReply('What changes? ' + tick + 'function solve() {}' + tick, []), 'What changes?')
})

test('the output guard replaces reference text and caps replies at 120 words', () => {
  const safe = guardReply('', [])
  assert.equal(guardReply('Return Array.from(new Set(orders))', ['return Array.from(new Set(orders));']), safe)
  assert.equal(guardReply('Try PUT for this request.', ['PUT']), safe)
  assert.equal(guardReply('word '.repeat(140), []).split(' ').length, 120)
})

test('SQL coaching blocks an unformatted complete query and permits a plain-language hint', () => {
  const query = 'SELECT sku, name\nFROM products\nWHERE price < 50\nORDER BY sku'
  assert.equal(guardReply(query, [], true), guardReply('', []))
  assert.equal(guardReply('Which columns identify an inventory row?', [], true), 'Which columns identify an inventory row?')
})

function captureResponse() {
  return {
    statusCode: 200, headers: {}, chunks: [], body: null, ended: false,
    status(code) { this.statusCode = code; return this },
    set(headers) { this.headers = headers },
    write(chunk) { this.chunks.push(chunk) },
    json(body) { this.body = body },
    end() { this.ended = true },
  }
}

function testConfig(model, apiKey = 'test-key') {
  return { apiKey, model }
}

test('the Gemini proxy vets streamed text and handles rate limits', async (t) => {
  const config = testConfig('gemini-3.1-flash-lite')

  const problem = coding[0]
  const reference = codingGrading[problem.id].reference.javascript
  const fence = String.fromCharCode(96).repeat(3)
  const chunks = ['What does the first comparison tell you?', '\n' + fence + '\n' + reference + '\n' + fence]
  const payload = chunks.map((text) => 'data: ' + JSON.stringify({
    candidates: [{ content: { role: 'model', parts: [{ text }] } }],
  }) + '\n\n').join('')

  const fetch = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    assert.ok(init.body.includes('[reference text removed]'))
    assert.ok(!init.body.includes('const clean'))
    return new Response(payload, { headers: { 'Content-Type': 'text/event-stream' } })
  })
  const request = { body: { question: 'What should I try?', work: reference } }
  const response = captureResponse()
  await respondToTutor(request, response, problem, config)
  assert.equal(response.headers['Content-Type'], 'text/event-stream')
  assert.ok(response.chunks.join('').includes(chunks[0]))
  assert.ok(!response.chunks.join('').includes('const clean'))
  assert.ok(response.ended)

  fetch.mock.mockImplementation(async () => Response.json({
    error: { status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded' },
  }, { status: 429 }))
  const throttled = captureResponse()
  await respondToTutor(request, throttled, problem, config)
  assert.equal(throttled.statusCode, 429)
  assert.match(throttled.body.message, /built-in hint/)
})

test('Hydrogen gets a reasoning budget and an empty upstream reply is reported', async (t) => {
  const settings = testConfig('models/gemini-4-hydrogen')
  const request = { body: { question: 'What should I try?' } }
  const response = captureResponse()
  let config
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.ok(new URL(url).pathname.endsWith(':generateContent'))
    config = JSON.parse(init.body).generationConfig
    return Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] })
  })
  await respondToTutor(request, response, coding[0], settings)
  assert.equal(config.thinkingConfig.thinkingLevel, 'LOW')
  assert.equal(config.maxOutputTokens, 2048)
  assert.equal(response.statusCode, 502)
  assert.match(response.body.message, /ran out of room/)

  fetch.mock.mockImplementation(async () => Response.json({
    error: { status: 'NOT_FOUND', message: 'model unavailable' },
  }, { status: 404 }))
  const missingModel = captureResponse()
  await respondToTutor(request, missingModel, coding[0], settings)
  assert.match(missingModel.body.message, /GEMINI_MODEL/)
})

test('Hydrogen retries once when Gemini is busy and returns the next reply', async (t) => {
  const busy = { error: { status: 'UNAVAILABLE', message: 'high demand' } }
  const response = captureResponse()
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    candidates: [{ content: { role: 'model', parts: [{ text: 'What would you compare first?' }] } }],
  }))
  fetch.mock.mockImplementationOnce(async () => Response.json(busy, { status: 503 }))
  await respondToTutor({ body: { question: 'What should I try?' } }, response, coding[0], testConfig('gemini-4-hydrogen'))
  assert.equal(fetch.mock.callCount(), 2)
  assert.ok(response.chunks.join('').includes('What would you compare first?'))
})
