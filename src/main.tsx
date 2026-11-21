import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter-tight'
import '@fontsource-variable/jetbrains-mono'
import { Shell } from './components/Shell'
import { Dashboard } from './pages/Dashboard'
import { MissingPage, TrackPage } from './pages/Tracks'
import { SettingsPage, UpcomingPage } from './pages/Settings'
import { ReviewPage } from './pages/Review'
import './styles.css'

const WorkspacePage = lazy(() => import('./pages/Workspace').then((module) => ({ default: module.WorkspacePage })))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="track/:trackId" element={<TrackPage />} />
          <Route path="problem/:problemId" element={
            <Suspense fallback={<main id="main" className="page-gutter interior"><p role="status">Loading workspace…</p></main>}>
              <WorkspacePage />
            </Suspense>
          } />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="interview" element={<UpcomingPage page="interview" />} />
          <Route path="stats" element={<UpcomingPage page="stats" />} />
          <Route path="*" element={<MissingPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
