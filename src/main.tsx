import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter-tight'
import '@fontsource-variable/jetbrains-mono'
import { Shell } from './components/Shell'
import { Dashboard } from './pages/Dashboard'
import { MissingPage, TrackPage } from './pages/Tracks'
import { SettingsPage } from './pages/Settings'
import { StatsPage } from './pages/Stats'
import { ReviewPage } from './pages/Review'
import './styles.css'

const WorkspacePage = lazy(() => import('./pages/Workspace').then((module) => ({ default: module.WorkspacePage })))
const InterviewPage = lazy(() => import('./pages/Interview').then((module) => ({ default: module.InterviewPage })))
const InterviewSessionPage = lazy(() => import('./pages/Interview').then((module) => ({ default: module.InterviewSessionPage })))
const StoriesPage = lazy(() => import('./pages/Stories').then((module) => ({ default: module.StoriesPage })))
const loading = <main id="main" tabIndex={-1} className="page-gutter interior"><p role="status">Loading workspace…</p></main>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="track/:trackId" element={<TrackPage />} />
          <Route path="problem/:problemId" element={
            <Suspense fallback={loading}>
              <WorkspacePage />
            </Suspense>
          } />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="stories" element={<Suspense fallback={loading}><StoriesPage /></Suspense>} />
          <Route path="interview" element={<Suspense fallback={loading}><InterviewPage /></Suspense>} />
          <Route path="interview/:sessionId" element={<Suspense fallback={loading}><InterviewSessionPage /></Suspense>} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="*" element={<MissingPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
