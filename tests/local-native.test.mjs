import assert from 'node:assert/strict'
import { mkdtemp, readdir, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import { coding } from '../content/coding.ts'
import { oopProblems } from '../content/oop.ts'
import { nativeHidden, nativeReferences } from '../content/private/native.ts'
import { LocalNativeRunner } from '../server/local-native.ts'
import { apiHost, isLocalApiRequest } from '../server/index.ts'

const runner = await LocalNativeRunner.detect()
const health = runner.health()
const problem = coding[0]

test('native references pass examples and hidden cases through the local runner', async (t) => {
  for (const language of ['java', 'cpp']) {
    await t.test(language, { skip: !health[language] && health.hints[language] }, async () => {
      for (const exercise of [...coding, ...oopProblems.filter(({ nativeOnly }) => nativeOnly === language)]) {
        const result = await runner.run({ problem: exercise, language, code: nativeReferences[language][exercise.id], action: 'submit' })
        assert.equal(result.error, undefined, exercise.id)
        assert.equal(result.cases.length, exercise.visible.length + nativeHidden(exercise.id).length, exercise.id)
        assert.ok(result.cases.every(({ passed }) => passed), exercise.id)
      }
    })
  }
})

test('reports a compiler error, kills infinite execution, and caps infinite output', { skip: !health.cpp && health.hints.cpp }, async () => {
  const run = (code) => runner.run({ problem, language: 'cpp', code, action: 'run' })
  assert.match((await run('bool mirrorSku(string sku) { this is invalid; }')).error, /error/i)
  assert.match((await run('bool mirrorSku(string sku) { while (true) {} }')).error, /Execution timed out/)
  assert.match((await run('bool mirrorSku(string sku) { while (true) cout << sku << endl; }')).error, /64 KiB output limit/)
})

test('terminates a subprocess when execution reaches the timeout', { skip: !health.java && health.hints.java }, async () => {
  const folder = await mkdtemp(join(tmpdir(), 'intern-prep-tree-test-'))
  try {
    const file = JSON.stringify(join(folder, 'escaped'))
    const code = 'boolean mirrorSku(String sku) throws Exception {\n' +
      '    String java = System.getProperty("java.home") + "/bin/java";\n' +
      '    new ProcessBuilder(java, "-cp", System.getProperty("java.class.path"), "Solution$Delayed", ' + file + ').start();\n' +
      '    Thread.sleep(9000);\n    return true;\n}\n' +
      'static class Delayed {\n  public static void main(String[] args) throws Exception {\n' +
      '    Thread.sleep(3900);\n    java.nio.file.Files.createFile(java.nio.file.Paths.get(args[0]));\n  }\n}'
    const result = await runner.run({ problem, language: 'java', code, action: 'run' })
    assert.match(result.error, /Execution timed out/)
    await delay(2000)
    assert.deepEqual(await readdir(folder), [])
  } finally {
    // Delete only the sentinel file from this test's temporary directory.
    const { unlink } = await import('node:fs/promises')
    await unlink(join(folder, 'escaped')).catch(() => {})
    await rmdir(folder)
  }
})

test('only the expected local host and explicitly local app origins are allowed', () => {
  assert.equal(apiHost, '127.0.0.1')
  assert.ok(isLocalApiRequest('127.0.0.1:4318', 'http://localhost:5173'))
  for (const origin of ['', 'null', 'http://127.0.0.1:4318', 'http://evil.example', 'https://localhost:5173', 'http://localhost:5173.evil.example']) {
    assert.ok(!isLocalApiRequest('127.0.0.1:4318', origin), origin)
  }
  assert.ok(!isLocalApiRequest('evil.example', 'http://localhost:5173'))
})
