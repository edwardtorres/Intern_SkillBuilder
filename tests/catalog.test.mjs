import assert from 'node:assert/strict'
import test from 'node:test'
import { loadPyodide } from 'pyodide'
import { coding } from '../content/coding.ts'
import { codingGrading } from '../content/private/coding.ts'
import { questions } from '../content/questions.ts'
import { choiceGrading } from '../content/private/questions.ts'

test('each reference solution passes every visible and hidden case', async () => {
  const python = await loadPyodide()
  for (const problem of coding) {
    const { hidden, reference } = codingGrading[problem.id]
    const solution = new Function(reference.javascript + '\nreturn ' + problem.entry)()
    python.runPython(reference.python)
    for (const { args, expected } of [...problem.visible, ...hidden]) {
      assert.deepEqual(solution(...structuredClone(args)), expected, 'JavaScript ' + problem.id)
      python.globals.set('_test_input', JSON.stringify(args))
      const output = python.runPython('import json\njson.dumps(' + problem.entry + '(*json.loads(_test_input)))')
      assert.deepEqual(JSON.parse(output), expected, 'Python ' + problem.id)
    }
  }
})

test('seed exercises have unique IDs and each scenario has an answer', () => {
  assert.equal(coding.filter((problem) => problem.difficulty === 'Easy').length, 14)
  assert.equal(coding.filter((problem) => problem.difficulty === 'Medium').length, 6)
  assert.deepEqual(['dsa', 'oop', 'git', 'systems'].map((track) => questions.filter((q) => q.track === track).length), [8, 10, 8, 6])
  assert.equal(new Set([...coding, ...questions].map((q) => q.id)).size, 52)
  for (const question of questions) assert.ok(question.options[choiceGrading[question.id][0]])
})
