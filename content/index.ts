import { coding } from './coding.ts'
import { questions } from './questions.ts'
import { sqlProblems, sqlQuestions } from './sql.ts'
import { behavioralProblems } from './behavioral.ts'
import { oopProblems } from './oop.ts'
import type { Problem, TrackId } from './types.ts'

export const problems: Problem[] = [...coding, ...questions, ...sqlProblems, ...sqlQuestions, ...behavioralProblems, ...oopProblems]
export const tracks: { id: TrackId; title: string; description: string }[] = [
  { id: 'dsa', title: 'Data Structures & Algorithms', description: 'Practice the patterns behind technical interview problems.' },
  { id: 'oop', title: 'Language & OOP Fundamentals', description: 'Read, reason about, and debug Python, JavaScript, Java, and C++.' },
  { id: 'git', title: 'Git, Agile & Jira', description: 'Work through branching, review, and sprint scenarios.' },
  { id: 'systems', title: 'Systems & Cloud Basics', description: 'Review Linux, networking, Docker, and Kubernetes fundamentals.' },
  { id: 'sql', title: 'SQL & Databases', description: 'Query a retail database and compare data models.' },
  { id: 'web', title: 'Web & Backend Basics', description: 'Explore REST APIs, Spring Boot, and React.' },
  { id: 'behavioral', title: 'Behavioral', description: 'Practice STAR stories, teamwork, and conflict questions.' },
]
