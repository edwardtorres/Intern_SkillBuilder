import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { coding } from '../content/coding.ts'
import { oopProblems } from '../content/oop.ts'
import { nativeHidden, nativeReferences } from '../content/private/native.ts'
import { buildNativeHarness, gradeNativeOutput } from '../server/native-harness.ts'

const temp = mkdtempSync(join(tmpdir(), 'intern-prep-native-'))
const java = process.env.JAVA_PATH || 'java'
const javac = process.env.JAVAC_PATH || 'javac'
const cpp = process.env.CXX || 'g++'
const executable = process.platform === 'win32' ? 'harness.exe' : 'harness'
const options = { cwd: temp, encoding: 'utf8', timeout: 20_000, windowsHide: true }
const marker = 'INTERN_PREP_LOCAL_CHECK'
let passed = 0
try {
  for (const problem of [...coding, ...oopProblems]) {
    const languages = problem.nativeOnly ? [problem.nativeOnly] : ['java', 'cpp']
    const tests = [...problem.visible, ...nativeHidden(problem.id)]
    for (const language of languages) {
      const source = buildNativeHarness(problem, language, nativeReferences[language][problem.id], tests, marker)
      try {
        let output
        if (language === 'java') {
          writeFileSync(join(temp, 'Main.java'), source)
          execFileSync(javac, ['--release', '13', '-encoding', 'UTF-8', 'Main.java'], options)
          output = execFileSync(java, ['-cp', temp, 'Main'], options)
        } else {
          writeFileSync(join(temp, 'main.cpp'), source)
          execFileSync(cpp, ['-std=c++17', 'main.cpp', '-o', executable], options)
          output = execFileSync(join(temp, executable), [], options)
        }
        const result = gradeNativeOutput(output, tests, marker)
        assert.deepEqual(result.cases.filter(({ passed }) => !passed), [])
        console.log(problem.id + ' (' + language + ') passed ' + tests.length + ' cases')
        passed++
      } catch (error) {
        throw new Error(problem.id + ' (' + language + ') failed', { cause: error })
      }
    }
  }
} finally {
  for (const file of readdirSync(temp)) rmSync(join(temp, file))
  rmdirSync(temp)
}
console.log(passed + ' native reference solutions passed')
