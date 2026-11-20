import assert from 'node:assert/strict'
import test from 'node:test'
import { coding } from '../content/coding.ts'
import { codingGrading } from '../content/private/coding.ts'
import { guardReply, respondToTutor } from '../server/tutor.ts'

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

test('the Gemini proxy vets streamed text and handles rate limits', async (t) => {
  const original = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = 'test-key'
  t.after(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = original
  })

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
  await respondToTutor(request, response, problem)
  assert.equal(response.headers['Content-Type'], 'text/event-stream')
  assert.ok(response.chunks.join('').includes(chunks[0]))
  assert.ok(!response.chunks.join('').includes('const clean'))
  assert.ok(response.ended)

  fetch.mock.mockImplementation(async () => Response.json({
    error: { status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded' },
  }, { status: 429 }))
  const throttled = captureResponse()
  await respondToTutor(request, throttled, problem)
  assert.equal(throttled.statusCode, 429)
  assert.match(throttled.body.message, /built-in hint/)
})
