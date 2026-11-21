import assert from 'node:assert/strict'
import test from 'node:test'
import { behavioralProblems, competencies, missingCompetencies } from '../content/behavioral.ts'
import { mastery } from '../src/db.ts'
import { validateBehavioralFeedback } from '../server/behavioral.ts'

test('behavioral mastery counts strongly rated prompts and saved stories cover their tags', () => {
  assert.equal(behavioralProblems.length, 12)
  assert.deepEqual(new Set(behavioralProblems.flatMap((problem) => problem.competencies)), new Set(Object.keys(competencies)))
  assert.ok(!missingCompetencies([{ tags: ['teamwork'] }]).includes('teamwork'))
  assert.equal(mastery(behavioralProblems, new Map([[behavioralProblems[0].id, { solved: true }]])), 8)
})

test('behavioral guard accepts focused questions and rejects rewritten answers', () => {
  const answer = 'I built a durable reporting tool for the local volunteer center.'
  const feedback = { rating: 'strong', questions: {
    structure: 'What was the challenge before you started?',
    specificity: 'Which change did you own personally?',
    impact: 'How did you measure the change?',
    length: 'Which background details could you cut?',
    followUp: 'How did your team handle data quality?',
  } }
  assert.deepEqual(validateBehavioralFeedback(feedback, answer), feedback)
  for (const followUp of [
    'I developed a robust reporting system for a neighborhood nonprofit.',
    'Would “I created a local reporting system” sound stronger?',
    'How did you build a durable reporting tool for the local volunteer center?',
    42,
  ]) {
    assert.equal(validateBehavioralFeedback({ ...feedback, questions: { ...feedback.questions, followUp } }, answer), undefined)
  }
})
