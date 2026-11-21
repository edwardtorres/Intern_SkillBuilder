import assert from 'node:assert/strict'
import test from 'node:test'
import { coding } from '../content/coding.ts'
import { oopProblems } from '../content/oop.ts'
import { nativeHidden, nativeReferences } from '../content/private/native.ts'
import { createJudge0, judge0Health, runNative } from '../server/judge0.ts'

const config = { url: 'http://judge0.test:2358', token: 'fixture-token' }
const problem = coding[0]
const base64 = (text) => Buffer.from(text).toString('base64')

function mockJudge(outcome, workers = [{ available: 1 }]) {
  let source, submission, polls = 0
  const client = createJudge0(config, async (url, init) => {
    assert.equal(init.redirect, 'error')
    assert.equal(init.headers.get('X-Auth-Token'), config.token)
    const address = new URL(url)
    assert.equal(address.origin, config.url)
    if (address.pathname === '/languages') return Response.json([
      { id: 62, name: 'Java (OpenJDK 13.0.1)' },
      { id: 52, name: 'C++ (GCC 7.4.0)' },
      { id: 54, name: 'C++ (GCC 9.2.0)' },
    ])
    if (address.pathname === '/workers') return Response.json(workers)
    assert.equal(address.searchParams.get('base64_encoded'), 'true')
    if (init.method === 'POST') {
      assert.equal(address.searchParams.get('wait'), 'false')
      submission = JSON.parse(init.body)
      source = Buffer.from(submission.source_code, 'base64').toString('utf8')
      return Response.json({ token: 'mock-token' }, { status: 201 })
    }
    assert.equal(address.pathname, '/submissions/mock-token')
    assert.ok(address.searchParams.get('fields').includes('compile_output'))
    if (++polls < 3) return Response.json({ status: { id: polls } })
    return Response.json(outcome(source))
  }, 0)
  return { client, sent: () => ({ polls, source, submission }) }
}

function accepted(source, cases) {
  const marker = source.match(/INTERN_PREP_[\da-f-]+/)[0]
  return {
    status: { id: 3 },
    stdout: base64(cases.map(({ expected }, i) => marker + ':' + i + ':2500:' + JSON.stringify(expected)).join('\n')),
  }
}

test('Judge0 Run sends base64 source and only examples, then polls queued and processing jobs', async () => {
  const { client, sent } = mockJudge((code) => accepted(code, problem.visible))
  const code = nativeReferences.cpp[problem.id]
  const result = await runNative(problem, 'cpp', code, 'run', AbortSignal.timeout(1000), client)
  const { source, submission, polls } = sent()
  assert.equal(polls, 3)
  assert.equal(submission.language_id, 54)
  assert.equal(submission.cpu_time_limit, 3)
  assert.equal(submission.enable_network, false)
  assert.equal(submission.compiler_options, '-std=c++17')
  assert.ok(source.includes(code))
  assert.equal(result.cases.length, 2)
  assert.ok(result.cases.every(({ passed, runtime }) => passed && runtime === 2.5))
})

test('Judge0 Submit grades the hidden cases and omits their values from the response', async () => {
  const tests = [...problem.visible, ...nativeHidden(problem.id)]
  const { client } = mockJudge((source) => accepted(source, tests))
  const result = await runNative(problem, 'java', nativeReferences.java[problem.id], 'submit', AbortSignal.timeout(1000), client)
  assert.equal(result.cases.length, tests.length)
  assert.ok(result.cases.every(({ passed }) => passed))
  assert.deepEqual(result.cases.filter(({ hidden }) => hidden)[0], { hidden: true, passed: true, runtime: 2.5, error: undefined })
})

test('Judge0 exposes compile errors and handles timeout, missing workers, and an unset URL', async () => {
  const signal = AbortSignal.timeout(1000)
  const compile = mockJudge(() => ({ status: { id: 6 }, compile_output: base64('Main.java: expected a return value') }))
  assert.match((await runNative(problem, 'java', 'x', 'run', signal, compile.client)).error, /expected a return value/)
  const time = mockJudge(() => ({ status: { id: 5 } }))
  assert.match((await runNative(problem, 'cpp', 'x', 'run', signal, time.client)).error, /timed out/)
  const offline = mockJudge(() => assert.fail('should not submit without workers'), [{ available: 0 }])
  assert.equal((await runNative(problem, 'cpp', 'x', 'run', signal, offline.client)).runtimeUnavailable, true)
  assert.deepEqual(await judge0Health(Promise.resolve(undefined)), { java: false, cpp: false })
  assert.deepEqual(await judge0Health(Promise.reject(new Error('bad URL'))), { java: false, cpp: false })
})

test('18 exercises provide all 30 native starter and reference pairs', () => {
  assert.equal(coding.length, 12)
  assert.equal(oopProblems.filter((problem) => problem.nativeOnly === 'java').length, 3)
  assert.equal(oopProblems.filter((problem) => problem.nativeOnly === 'cpp').length, 3)
  for (const problem of [...coding, ...oopProblems]) {
    for (const language of problem.nativeOnly ? [problem.nativeOnly] : ['java', 'cpp']) {
      assert.ok(problem.native[language].starter.includes(problem.native[language].signature), problem.id)
      assert.ok(nativeReferences[language][problem.id], problem.id)
      assert.ok(nativeHidden(problem.id).length, problem.id)
    }
  }
})
