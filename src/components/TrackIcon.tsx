import { Binary, Boxes, Braces, Database, GitBranch, MessagesSquare, PanelsTopLeft } from 'lucide-react'
import type { TrackId } from '../../content/types'

const icons = { dsa: Braces, oop: Boxes, git: GitBranch, systems: Binary, sql: Database, web: PanelsTopLeft, behavioral: MessagesSquare }

export function TrackIcon({ track, size = 20 }: { track: TrackId; size?: number }) {
  const Icon = icons[track]
  return <Icon size={size} strokeWidth={1.45} aria-hidden="true" />
}
