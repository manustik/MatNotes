import { useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { Toaster } from 'sonner'
import { I18nProvider } from '@/lib/i18n'
import { useAuthStore } from '@/stores/auth-store'
import { AppShell } from '@/components/layout/app-shell'

// Lazy load all pages
const LoginPage = lazy(() => import('@/pages/auth/login'))
const RegisterPage = lazy(() => import('@/pages/auth/register'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/forgot-password'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/reset-password'))
const HomePage = lazy(() => import('@/pages/home'))
const NewSessionPage = lazy(() => import('@/pages/session/new-session'))
const SessionDetailPage = lazy(() => import('@/pages/session/session-detail'))
const EditSessionPage = lazy(() => import('@/pages/session/edit-session'))
const StatsPage = lazy(() => import('@/pages/stats'))
const ProfilePage = lazy(() => import('@/pages/profile'))
const WeightPage = lazy(() => import('@/pages/profile/weight'))
const CompetitionsPage = lazy(() => import('@/pages/profile/competitions'))
const NewCompetitionPage = lazy(() => import('@/pages/profile/competitions/new-competition'))
const CompetitionDetailPage = lazy(() => import('@/pages/profile/competitions/competition-detail'))
const GamePlanPage = lazy(() => import('@/pages/profile/game-plan'))
const CurriculumPage = lazy(() => import('@/pages/profile/curriculum'))
const AiInsightsPage = lazy(() => import('@/pages/ai/insights'))
const ToolsPage = lazy(() => import('@/pages/tools'))
const TimerPage = lazy(() => import('@/pages/tools/timer'))

function LoadingFallback() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center">
      <Loader2 className="size-5 animate-spin text-white/30" />
    </div>
  )
}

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
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />

          <Route element={<PublicRoute />}>
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
          </Route>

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
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </I18nProvider>
  )
}
