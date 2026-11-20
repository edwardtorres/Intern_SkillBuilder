import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Terminal } from 'lucide-react'

type Commit = { id: string; message: string }
type Repo = { current: string; branches: Map<string, Commit[]>; file: 'modified' | 'staged' | 'clean'; serial: number }
const initial: Repo = { current: 'main', branches: new Map([['main', [{ id: 'a1b2c3d', message: 'Initialize inventory search' }]]]), file: 'modified', serial: 1 }
const commands = 'git status · git branch · git switch -c <branch> · git switch <branch> · git add inventory.js · git commit -m "message" · git log'

function command(input: string, repo: Repo): [Repo, string] {
  if (input === 'help') return [repo, commands]
  if (input === 'git status') {
    const status = { modified: 'Changes not staged: inventory.js', staged: 'Changes to be committed: inventory.js', clean: 'Working tree clean.' }
    return [repo, 'On branch ' + repo.current + '\n' + status[repo.file]]
  }
  if (input === 'git branch') return [repo, [...repo.branches.keys()].map((name) => (name === repo.current ? '* ' : '  ') + name).join('\n')]
  if (input === 'git log' || input === 'git log --oneline') {
    return [repo, (repo.branches.get(repo.current) ?? []).map((item) => item.id + ' ' + item.message).join('\n')]
  }
  const switchBranch = input.match(/^git switch\s+(-c\s+)?([a-zA-Z0-9][\w/-]*)$/)
  if (switchBranch) {
    const [, create, name] = switchBranch
    if (repo.branches.has(name) === Boolean(create)) return [repo, create ? 'That branch already exists.' : 'Branch not found.']
    const branches = new Map(repo.branches)
    if (create) branches.set(name, branches.get(repo.current) ?? [])
    return [{ ...repo, current: name, branches }, 'Switched to ' + (create ? 'new branch ' : 'branch ') + name]
  }
  if (input === 'git add inventory.js' || input === 'git add .') {
    return repo.file === 'modified' ? [{ ...repo, file: 'staged' }, 'Staged inventory.js.'] : [repo, 'No new changes to stage.']
  }
  const commit = input.match(/^git commit -m\s+["'](.+)["']$/)
  if (commit) {
    if (repo.file !== 'staged') return [repo, 'No staged changes to commit.']
    const id = (0xb20e00 + repo.serial).toString(16)
    const branches = new Map(repo.branches)
    branches.set(repo.current, [{ id, message: commit[1] }, ...(branches.get(repo.current) ?? [])])
    return [{ ...repo, branches, serial: repo.serial + 1, file: 'clean' }, '[' + repo.current + ' ' + id + '] ' + commit[1]]
  }
  return [repo, 'Command unavailable in this simulation. Type help for available commands.']
}

export function GitTerminal() {
  const [repo, setRepo] = useState(initial)
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const output = useRef<HTMLDivElement>(null)
  useEffect(() => { if (output.current) output.current.scrollTop = output.current.scrollHeight }, [history])

  function run(event: FormEvent) {
    event.preventDefault()
    const text = input.trim()
    if (!text) return
    const [next, reply] = command(text, repo)
    setRepo(next)
    setHistory((current) => [...current.slice(-39), repo.current + ' $ ' + text + '\n' + reply])
    setInput('')
  }

  return <details className="glass-card git-terminal">
    <summary><Terminal size={19} aria-hidden="true" /> Simulated Git terminal</summary>
    <p>Create a feature branch and commit the change to <code>inventory.js</code>. Try <code>git status</code> or <code>help</code>.</p>
    <div className="git-output" role="log" aria-label="Terminal output" ref={output}>{history.map((line, index) => <pre key={index}>{line}</pre>)}</div>
    <form className="git-input" onSubmit={run}>
      <label htmlFor="git-command">{repo.current} $</label>
      <input id="git-command" value={input} onChange={(event) => setInput(event.target.value)} maxLength={160} autoComplete="off" spellCheck={false} />
      <button type="submit" className="secondary-button" disabled={!input.trim()}>Run command</button>
    </form>
  </details>
}
