import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { Toaster } from 'sonner'
import { I18nProvider } from '@/lib/i18n'
import { useAuthStore } from '@/stores/auth-store'
import { AppShell } from '@/components/layout/app-shell'
import LoginPage from '@/pages/auth/login'
import RegisterPage from '@/pages/auth/register'
import HomePage from '@/pages/home'
import NewSessionPage from '@/pages/session/new-session'
import SessionDetailPage from '@/pages/session/session-detail'
import EditSessionPage from '@/pages/session/edit-session'
import StatsPage from '@/pages/stats'
import ProfilePage from '@/pages/profile'
import WeightPage from '@/pages/profile/weight'
import CompetitionsPage from '@/pages/profile/competitions'
import NewCompetitionPage from '@/pages/profile/competitions/new-competition'
import CompetitionDetailPage from '@/pages/profile/competitions/competition-detail'
import GamePlanPage from '@/pages/profile/game-plan'
import CurriculumPage from '@/pages/profile/curriculum'
import AiInsightsPage from '@/pages/ai/insights'
import WeeklySummaryPage from '@/pages/ai/weekly-summary'
import ToolsPage from '@/pages/tools'
import TimerPage from '@/pages/tools/timer'

function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuthStore()

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#080B12]">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />
  }

  return <Outlet />
}

function PublicRoute() {
  const { isAuthenticated, loading } = useAuthStore()

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#080B12]">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/home" replace />
  }

  return <Outlet />
}

export default function App() {
  const init = useAuthStore((s) => s.init)

  useEffect(() => {
    init()
  }, [init])

  return (
    <I18nProvider>
    <BrowserRouter>
      <Toaster
        theme="dark"
        position="top-center"
        toastOptions={{
          style: {
            background: 'rgba(14,18,25,0.9)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.8)',
            backdropFilter: 'blur(12px)',
          },
        }}
      />
      <Routes>
        {/* Redirect root to /home */}
        <Route path="/" element={<Navigate to="/home" replace />} />

        {/* Public auth routes */}
        <Route element={<PublicRoute />}>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
        </Route>

        {/* Protected routes inside AppShell */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/session/new" element={<NewSessionPage />} />
            <Route path="/session/:id" element={<SessionDetailPage />} />
            <Route path="/session/:id/edit" element={<EditSessionPage />} />
            <Route path="/tools" element={<ToolsPage />} />
            <Route path="/tools/timer" element={<TimerPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/weight" element={<WeightPage />} />
            <Route path="/profile/competitions" element={<CompetitionsPage />} />
            <Route path="/profile/competitions/new" element={<NewCompetitionPage />} />
            <Route path="/profile/competitions/:id" element={<CompetitionDetailPage />} />
            <Route path="/profile/game-plan" element={<GamePlanPage />} />
            <Route path="/profile/curriculum" element={<CurriculumPage />} />
            <Route path="/ai/insights" element={<AiInsightsPage />} />
            <Route path="/ai/weekly-summary" element={<WeeklySummaryPage />} />
          </Route>
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
    </I18nProvider>
  )
}
