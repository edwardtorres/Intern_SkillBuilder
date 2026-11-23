import { Component, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowRight, Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useReviewTime } from '../pages/Review'

const links = [
  ['/', 'Tracks'], ['/review', 'Review Queue'], ['/interview', 'Interview Mode'], ['/stats', 'Stats'], ['/settings', 'Settings'],
]

export function CircleArrow({ diagonal = false }: { diagonal?: boolean }) {
  return <span className="circle-arrow" aria-hidden="true">{diagonal ? <ArrowDownRight size={20} /> : <ArrowRight size={20} />}</span>
}

class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  render() {
    if (!this.state.failed) return this.props.children
    return <main id="main" tabIndex={-1} className="interior page-gutter">
      <section className="glass-card empty-state" role="alert">
        <h1>This page couldn’t load.</h1>
        <p>Reload to try again, or return to your tracks.</p>
        <div className="button-row"><button className="primary-button" onClick={() => window.location.reload()}>Reload page</button>
          <Link className="secondary-button" to="/">All tracks</Link></div>
      </section>
    </main>
  }
}

export function Shell() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const now = useReviewTime()
  const due = useLiveQuery(() => db.review.where('dueAt').belowOrEqual(now).count(), [now], 0)
  useEffect(() => { setOpen(false) }, [location.pathname])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <>
      <div className="backdrop" aria-hidden="true" />
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header page-gutter">
        <div className="header-inner">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
            Intern Prep
          </Link>
          <nav className="desktop-nav" aria-label="Primary">
            <NavLink end to="/">Tracks</NavLink>
            <NavLink to="/review">Review Queue <span className="count-badge" aria-label={due + ' due'}>{due}</span></NavLink>
            <NavLink to="/interview">Interview Mode</NavLink>
          </nav>
          <div className="menu-anchor" ref={menu} onBlur={(event) => {
            if (!menu.current?.contains(event.relatedTarget)) setOpen(false)
          }} onKeyDown={(event) => {
            if (event.key === 'Escape' && open) { setOpen(false); trigger.current?.focus() }
          }}>
            <button ref={trigger} className="menu-trigger" aria-label="Navigation menu" aria-expanded={open} aria-controls="navigation-menu" onClick={() => setOpen(!open)}>
              <span>Menu</span>{open ? <X size={17} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
            </button>
            <nav id="navigation-menu" className="menu-popover" aria-label="All pages" hidden={!open}>
              {links.map(([path, label]) => <NavLink end key={path} to={path} onClick={() => setOpen(false)}>{label}
                {path === '/review' ? <span className="count-badge" aria-label={due + ' due'}>{due}</span> : <span className="status-dot" />}
              </NavLink>)}
            </nav>
          </div>
        </div>
      </header>
      <ScreenBoundary key={location.pathname}><Outlet /></ScreenBoundary>
    </>
  )
}
