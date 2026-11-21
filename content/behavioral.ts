import type { BehavioralProblem } from './types.ts'

export const competencies = {
  motivation: 'Motivation & AutoZone', teamwork: 'Teamwork', conflict: 'Conflict resolution',
  resilience: 'Learning from failure', leadership: 'Leadership without authority',
  deadlines: 'Delivering under pressure', learning: 'Learning quickly',
  customer: 'Customer & user focus', technical: 'Technical ownership',
} as const

export type Competency = keyof typeof competencies
export const starFields = { situation: 'Situation', task: 'Task', action: 'Action', result: 'Result' } as const

export interface Story {
  id: string
  title: string
  star: Record<keyof typeof starFields, string>
  tags: Competency[]
  updatedAt: number
}

export const behavioralCriteria = {
  structure: 'STAR structure', specificity: 'Specificity', impact: 'Measurable results',
  length: 'Answer length', followUp: 'Interviewer follow-up',
} as const

export interface BehavioralFeedback {
  rating: 'strong' | 'developing' | 'needs-work'
  questions: Record<keyof typeof behavioralCriteria, string>
}

function prompt(id: string, title: string, question: string, tags: Competency[]): BehavioralProblem {
  return {
    id, title, prompt: question, competencies: tags, pattern: competencies[tags[0]],
    track: 'behavioral', type: 'behavioral', difficulty: 'Easy',
  }
}

export const behavioralProblems = [
  prompt('why-autozone', 'Why AutoZone?', 'Why do you want to intern in IT at AutoZone? Connect one thing you’ve learned about the company or its users to something you’ve done or want to learn.', ['motivation', 'customer']),
  prompt('why-this-internship', 'Why This Internship?', 'What makes an internship that combines software development and systems engineering a good fit for you? Describe the kind of problem you would like to contribute to.', ['motivation', 'technical']),
  prompt('team-handoff', 'Make a Team Handoff Work', 'Tell me about a time a teammate depended on your work. How did you clarify expectations, communicate changes, and know the handoff worked?', ['teamwork']),
  prompt('resolve-disagreement', 'Disagree on an Approach', 'Describe a disagreement about how to approach a task or design. How did you understand the other person’s reasoning, and how did the team decide?', ['conflict', 'teamwork']),
  prompt('own-a-mistake', 'Own a Mistake', 'Tell me about a mistake that affected your work or someone else’s. What did you do after noticing it, and what did you change for the next attempt?', ['resilience']),
  prompt('lead-without-role', 'Lead Without a Title', 'Describe a time you got people moving in the same direction without being the formal lead. What did you do that made it easier for others to act?', ['leadership', 'teamwork']),
  prompt('tight-deadline', 'Deliver Under a Tight Deadline', 'Tell me about a deadline you were at risk of missing. How did you decide what to cut or keep, and what did you ultimately deliver?', ['deadlines']),
  prompt('learn-new-tool', 'Learn a New Tool Fast', 'Describe a time you needed to use an unfamiliar tool or framework quickly. How did you decide what to learn first and verify it solved the problem?', ['learning', 'technical']),
  prompt('listen-to-users', 'Start With the User', 'Share an example where feedback from a user or customer changed your approach. What did you observe, change, and measure afterward?', ['customer']),
  prompt('project-proud', 'A Project You’re Proud Of', 'Walk me through a technical project you’re proud of. What did you personally own, which tradeoff mattered most, and how did you know the result was useful?', ['technical']),
  prompt('recover-a-demo', 'Recover a Demo That Went Wrong', 'Describe a demo, deployment, or presentation that went differently than planned. How did you respond in the moment, and what did you do afterward?', ['resilience', 'deadlines']),
  prompt('improve-team-workflow', 'Improve a Team Workflow', 'Tell me about a process that slowed a group down. How did you get buy-in for a change and determine whether it helped?', ['leadership', 'teamwork']),
]

export function missingCompetencies(stories: Story[]): Competency[] {
  const covered = new Set(stories.flatMap(({ tags }) => tags))
  return (Object.keys(competencies) as Competency[]).filter((tag) => !covered.has(tag))
}
