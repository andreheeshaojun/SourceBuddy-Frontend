import { Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppShell from './components/AppShell'
import LoadingSpinner from './components/LoadingSpinner'

// Pages - imported directly (swap to React.lazy for code-splitting when ready)
import LandingPage from './pages/LandingPage'
import DiscoverPage from './pages/DiscoverPage'
import ComparePage from './pages/ComparePage'
import NetworkPage from './pages/NetworkPage'
import PersonDetailPage from './pages/PersonDetailPage'
import PipelinePage from './pages/PipelinePage'
import DealDetailPage from './pages/DealDetailPage'
import CompanyDetailPage from './pages/CompanyDetailPage'
import WatchlistsPage from './pages/WatchlistsPage'
import SettingsPage from './pages/SettingsPage'
import AboutPage from './pages/AboutPage'
import AIPage from './pages/AIPage'

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingSpinner />}>
        <Routes>
          {/* ── Public (no shell) ─────────────────────────────────── */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />

          {/* ── Authenticated (with AppShell) ─────────────────────── */}
          <Route element={<AppShell />}>
            <Route path="/discover"              element={<DiscoverPage />} />
            <Route path="/compare"               element={<ComparePage />} />
            <Route path="/network"               element={<NetworkPage />} />
            <Route path="/network/:personId"     element={<PersonDetailPage />} />
            <Route path="/pipeline"              element={<PipelinePage />} />
            <Route path="/pipeline/:dealId"      element={<DealDetailPage />} />
            <Route path="/companies/:companyId"  element={<CompanyDetailPage />} />
            <Route path="/watchlists"            element={<WatchlistsPage />} />
            <Route path="/ai"                    element={<AIPage />} />
            <Route path="/settings"              element={<SettingsPage />} />
          </Route>

          {/* ── Catch-all ─────────────────────────────────────────── */}
          <Route path="*" element={<Navigate to="/discover" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
