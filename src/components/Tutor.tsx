import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowUp, Lightbulb, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { apiRequest, errorMessage } from '../api'
import { db, updateProgress } from '../db'
import type { Progress } from '../db'
import type { EditorLanguage, HintLevel, Problem, RevealedHint } from '../../content/types'
import { useTutorState } from '../use-tutor-state'

type MascotState = 'idle' | 'thinking' | 'celebrating'

function Mascot({ state }: { state: MascotState }) {
  return <svg className={'mascot mascot-' + state} viewBox="0 0 126 108" role="img" aria-label={'Tutor mascot · ' + state} fill="none">
    <path className="mascot-spark" d="M22 23v12M16 29h12M104 19v9M99.5 23.5h9M113 49v8M109 53h8" stroke="#ffc2ad" strokeWidth="2" strokeLinecap="round" />
    <ellipse cx="62" cy="96" rx="35" ry="6" fill="#061726" opacity=".65" />
    <path d="M56 18c-9 2-17 9-20 21-3 9-1 12-9 18-5 4-8 7-7 12 1 4 6 5 13 2-1 12-1 23 6 25 5 2 10-1 14-7 6 2 14 2 20-1 5 6 10 8 15 5 5-2 6-10 2-20 5 1 13 1 16-4 3-5-1-9-6-11-8-3-10-4-12-15-2-11-13-26-24-26-3 0-5 1-8 1Z" fill="#e9f4f8" stroke="#081b2b" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M59 17c-1-6 0-10 5-12m-3 12c4-4 8-6 13-5" stroke="#e9f4f8" strokeWidth="2.5" strokeLinecap="round" />
    <g className="mascot-face"><ellipse cx="47" cy="51" rx="2.9" ry="4.2" fill="#081b2b" /><ellipse cx="70" cy="51" rx="2.9" ry="4.2" fill="#081b2b" />
    <path d="M54 60c3 4 7 4 10 0" stroke="#081b2b" strokeWidth="2.2" strokeLinecap="round" />
    <ellipse cx="41" cy="59" rx="4" ry="2" fill="#ed9b89" /><ellipse cx="77" cy="59" rx="4" ry="2" fill="#ed9b89" /></g>
    <path d="M47 83c-2-4-3-7-2-11m36 11c1-3 1-7 0-10" stroke="#a3bfd0" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
}

interface TutorProps {
  problem: Problem
  work: string
  language?: EditorLanguage
  progress: Progress
  resultSummary: string
  celebrating: boolean
  reviewRound?: number
}

export function Tutor({ problem, work, language, progress, resultSummary, celebrating, reviewRound }: TutorProps) {
  const conversation = reviewRound === undefined ? problem.id : problem.id + ':review:' + reviewRound
  const tutorState = useTutorState()
  const turns = useLiveQuery(() => db.chat.where('problemId').equals(conversation).sortBy('id'), [conversation], [])
  const [reviewHint, setReviewHint] = useState<HintLevel>(0)
  const hintLevel = reviewRound === undefined ? progress.hintLevel : reviewHint
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [hintBusy, setHintBusy] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [partial, setPartial] = useState('')
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  const scrollArea = useRef<HTMLDivElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight
  }, [turns, partial, pending])

  async function hint() {
    if (clearing || hintBusy || !('hints' in problem) || hintLevel >= 3) return
    setHintBusy(true)
    setError('')
    try {
      await db.transaction('rw', db.progress, db.chat, db.review, db.activity, async () => {
        if (reviewRound !== undefined) {
          const level = (reviewHint + 1) as RevealedHint
          await updateProgress(problem.id, (score) => {
            if (score.hintLevel < level) score.hintLevel = level
          }, { type: 'hint', level })
          await saveHint(level, problem.hints[level - 1])
          return
        }
        await updateProgress(problem.id, (score) => {
          if (score.hintLevel < 3) score.hintLevel = (score.hintLevel + 1) as RevealedHint
        })
        const score = await db.progress.get(problem.id)
        if (score?.hintLevel && score.hintLevel > progress.hintLevel) {
          const level = score.hintLevel
          await saveHint(level, problem.hints[level - 1])
        }
      })
      if (reviewRound !== undefined) setReviewHint((reviewHint + 1) as RevealedHint)
    } catch {
      setError('The browser could not save the hint.')
    } finally {
      setHintBusy(false)
    }
  }

  function saveHint(level: RevealedHint, text: string) {
    const label = ['Nudge', 'Pattern', 'Outline'][level - 1]
    return db.chat.add({ problemId: conversation, role: 'assistant', text: 'Hint ' + level + ' · ' + label + '\n' + text })
  }

  async function clearChat() {
    if (clearing || hintBusy) return
    setClearing(true)
    request.current?.abort()
    setError('')
    try {
      await db.chat.where('problemId').equals(conversation).delete()
    } catch {
      setError('The browser could not clear this conversation.')
    } finally {
      setClearing(false)
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault()
    const question = input.trim()
    if (!question || clearing || request.current || tutorState !== 'ready') return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError('')
    setInput('')
    let answer = ''
    try {
      const { history, questionId } = await db.transaction('rw', db.chat, async () => {
        const history = await db.chat.where('problemId').equals(conversation).reverse().limit(8).toArray()
        const questionId = await db.chat.add({ problemId: conversation, role: 'learner', text: question })
        return { history: history.reverse(), questionId }
      })
      controller.signal.throwIfAborted()
      const response = await apiRequest(problem.id, 'tutor', {
        question, work, language, hintLevel, passed: progress.solved,
        results: resultSummary, history,
      }, controller.signal)
      const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader()
      if (!reader) throw new Error('The tutor returned an empty response.')
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += value
        const events = buffer.split('\n\n')
        buffer = events.pop() ?? ''
        for (const event of events) {
          if (event.startsWith('data: ')) answer += JSON.parse(event.slice(6))
        }
        setPartial(answer)
      }
      controller.signal.throwIfAborted()
      if (!answer.trim()) throw new Error('The tutor returned an empty response. Try asking again.')
      await db.transaction('rw', db.chat, async () => {
        const savedQuestion = await db.chat.get(questionId)
        if (!controller.signal.aborted && savedQuestion) {
          await db.chat.add({ problemId: conversation, role: 'assistant', text: answer })
        }
      })
    } catch (problem) {
      if (!controller.signal.aborted) {
        setError(errorMessage(problem))
        setInput((current) => current || question)
      }
    } finally {
      request.current = null
      setPending(false)
      setPartial('')
    }
  }

  const mascotState = pending ? 'thinking' : celebrating ? 'celebrating' : 'idle'
  return <section className="tutor-area" aria-labelledby="tutor-title">
    <div className="tutor-bubble">
      <div className="panel-heading">
        <h2 id="tutor-title"><span className="status-dot accent-dot" /> AI Assistant</h2>
        <div className="tutor-actions">
          {'hints' in problem && <button type="button" className="tutor-action" disabled={hintLevel === 3 || hintBusy || clearing} onClick={() => void hint()}>
            <Lightbulb size={16} aria-hidden="true" /> {hintLevel === 3 ? 'Hints used' : 'Next hint'} <span>{hintLevel}/3</span>
          </button>}
          <button type="button" className="tutor-action" disabled={clearing || hintBusy || (turns.length === 0 && !pending)} onClick={() => void clearChat()}>
            <Trash2 size={14} aria-hidden="true" /> Clear chat
          </button>
        </div>
      </div>
      <div className="chat-history" role="log" ref={scrollArea} aria-label="Tutor conversation">
        {turns.length === 0 && <p className="chat-turn assistant">Where are you stuck? Tell me what you’ve tried so far.</p>}
        {turns.map((turn) => <p className={'chat-turn ' + turn.role} key={turn.id}>{turn.text}</p>)}
        {pending && !partial && <p className="chat-turn assistant">Thinking…</p>}
        {partial && <p className="chat-turn assistant">{partial}</p>}
      </div>
      {tutorState !== 'ready' && <p className="tutor-error" role="status">{tutorState === 'checking'
        ? 'Checking the tutor connection…'
        : 'Tutor offline. Check your Gemini settings and restart the API. Built-in hints are still available.'}</p>}
      {error && <p className="tutor-error" role="alert">{error}</p>}
      <form className="chat-form" onSubmit={ask}>
        <label className="sr-only" htmlFor="tutor-input">Ask the tutor</label>
        <span id="tutor-shortcuts" className="sr-only">Press Enter to send or Shift+Enter for a new line.</span>
        <textarea id="tutor-input" aria-describedby="tutor-shortcuts" placeholder="Ask the tutor…" rows={2} value={input} disabled={tutorState !== 'ready'}
          onChange={(event) => setInput(event.target.value)} maxLength={1600}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }}
        />
        <button type="submit" title="Send message" aria-label="Send message" disabled={tutorState !== 'ready' || clearing || pending || !input.trim()}><ArrowUp size={19} aria-hidden="true" /></button>
      </form>
    </div>
    <Mascot state={mascotState} />
  </section>
}
