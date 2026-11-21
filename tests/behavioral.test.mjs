import assert from 'node:assert/strict'
import test from 'node:test'
import { behavioralProblems, competencies, missingCompetencies } from '../content/behavioral.ts'
import { mastery } from '../src/db.ts'
import { reviewBehavioral, validateBehavioralFeedback } from '../server/behavioral.ts'

const answer = 'I built a durable reporting tool for the local volunteer center.'
const feedback = { rating: 'strong', questions: {
  structure: 'What was the challenge before you started?',
  specificity: 'Which change did you own personally?',
  impact: 'Beyond the immediate result, how did you measure the change?',
  length: 'If you had less time, which background details could you cut?',
  followUp: 'How did your team handle data quality?',
} }

test('behavioral mastery counts strongly rated prompts and saved stories cover their tags', () => {
  assert.equal(behavioralProblems.length, 12)
  assert.deepEqual(new Set(behavioralProblems.flatMap((problem) => problem.competencies)), new Set(Object.keys(competencies)))
  assert.ok(!missingCompetencies([{ tags: ['teamwork'] }]).includes('teamwork'))
  assert.equal(mastery(behavioralProblems, new Map([[behavioralProblems[0].id, { solved: true }]])), 8)
})

test('behavioral guard accepts focused questions and rejects rewritten answers', () => {
  assert.deepEqual(validateBehavioralFeedback(feedback, answer), feedback)
  for (const followUp of [
    'I developed a robust reporting system for a neighborhood nonprofit.',
    'Would “I created a local reporting system” sound stronger?',
    'How about saying that the new reporting system streamlined operations for local volunteers?',
    'How did you build a durable reporting tool for the local volunteer center?',
    42,
  ]) {
    assert.equal(validateBehavioralFeedback({ ...feedback, questions: { ...feedback.questions, followUp } }, answer), undefined)
  }
})

test('the coach retries rejected Gemini output and releases only guarded feedback', async (t) => {
  let calls = 0
  const candidate = 'I developed a robust reporting system for a neighborhood nonprofit.'
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const payload = JSON.parse(init.body)
    const instructions = payload.systemInstruction.parts[0].text
    assert.match(instructions, /Never compose, rewrite/)
    const value = ++calls === 1 ? { ...feedback, questions: { ...feedback.questions, structure: candidate } } : feedback
    if (calls > 1) assert.match(instructions, /previous output was rejected/)
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(value) }] } }] })
  })
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body },
  }
  await reviewBehavioral({ body: { answer } }, response, behavioralProblems[0], { apiKey: 'fixture', model: 'gemini-3.1-flash-lite' })
  assert.equal(response.statusCode, 200)
  assert.equal(calls, 2)
  assert.deepEqual(response.body, feedback)
})
