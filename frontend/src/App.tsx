import { useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { Toaster } from 'sonner'
import { I18nProvider, useTranslation } from '@/lib/i18n'
import { useAuthStore } from '@/stores/auth-store'
import { AppShell } from '@/components/layout/app-shell'
import { supabase } from '@/lib/supabase'
import { startAppTour } from '@/lib/app-tour'

// Lazy load all pages
const LoginPage = lazy(() => import('@/pages/auth/login'))
const RegisterPage = lazy(() => import('@/pages/auth/register'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/forgot-password'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/reset-password'))
const OnboardingPage = lazy(() => import('@/pages/onboarding'))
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
const EditCompetitionPage = lazy(() => import('@/pages/profile/competitions/edit-competition'))
const GamePlanPage = lazy(() => import('@/pages/profile/game-plan'))
const BugReportPage = lazy(() => import('@/pages/profile/bug-report'))
const AiInsightsPage = lazy(() => import('@/pages/ai/insights'))
const UpgradePage = lazy(() => import('@/pages/upgrade'))
const ToolsPage = lazy(() => import('@/pages/tools'))
const TimerPage = lazy(() => import('@/pages/tools/timer'))
const TermsPage = lazy(() => import('@/pages/legal/terms'))
const PrivacyPage = lazy(() => import('@/pages/legal/privacy'))
const UsernameSetupPage = lazy(() => import('@/pages/username-setup'))
const DiscoverPage = lazy(() => import('@/pages/discover'))
const SharedSessionDetailPage = lazy(() => import('@/pages/discover/session-detail'))
const NotificationsPage = lazy(() => import('@/pages/notifications'))
const PublicProfilePage = lazy(() => import('@/pages/user'))
const FollowersPage = lazy(() => import('@/pages/user/followers'))
const FollowingPage = lazy(() => import('@/pages/user/following'))
const AdminLayout = lazy(() => import('@/pages/admin/layout').then((m) => ({ default: m.AdminLayout })))
const AdminOverviewPage = lazy(() => import('@/pages/admin/overview'))
const AdminUsersListPage = lazy(() => import('@/pages/admin/users-list'))
const AdminUserDetailPage = lazy(() => import('@/pages/admin/user-detail'))
const AdminAiUsagePage = lazy(() => import('@/pages/admin/ai-usage'))
const AdminCodesPage = lazy(() => import('@/pages/admin/codes'))
const AdminReferralsPage = lazy(() => import('@/pages/admin/referrals'))
const AdminAnnouncementsPage = lazy(() => import('@/pages/admin/announcements'))

function LoadingFallback() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center">
      <Loader2 className="size-5 animate-spin text-white/30" />
    </div>
  )
}

function ProtectedRoute() {
  const { isAuthenticated, loading, user } = useAuthStore()
  const { t } = useTranslation()
  const [onboardingChecked, setOnboardingChecked] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showUsernameSetup, setShowUsernameSetup] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [shouldTour, setShouldTour] = useState(false)

  useEffect(() => {
    if (!user || loading) return
    supabase
      .from('profiles')
      .select('onboarding_completed, username, is_admin')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (error) {
          setOnboardingChecked(true)
          return
        }
        if (data?.is_admin === true) {
          setIsAdmin(true)
          setOnboardingChecked(true)
          return
        }
        if (data && data.onboarding_completed === false) {
          setShowOnboarding(true)
        } else if (data && !data.username) {
          setShowUsernameSetup(true)
        }
        setOnboardingChecked(true)
      })
  }, [user, loading])

  // Trigger tour after onboarding completes
  useEffect(() => {
    if (!shouldTour) return
    // Wait for AppShell to render with nav elements
    const timer = setTimeout(() => {
      startAppTour()
      setShouldTour(false)
    }, 600)
    return () => clearTimeout(timer)
  }, [shouldTour, t])

  const handleOnboardingComplete = useCallback(async () => {
    setShowOnboarding(false)
    // After onboarding, check if username is set (new users might not have it)
    if (user) {
      const { data } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .single()
      if (data && !data.username) {
        setShowUsernameSetup(true)
        return
      }
    }
    setShouldTour(true)
  }, [user])

  const handleUsernameSetupComplete = useCallback(() => {
    setShowUsernameSetup(false)
    setShouldTour(true)
  }, [])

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

  if (!onboardingChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#080B12]">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  // Admin accounts can ONLY access /admin — kick them out of the regular app.
  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  if (showOnboarding) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <OnboardingPage onComplete={handleOnboardingComplete} />
      </Suspense>
    )
  }

  if (showUsernameSetup) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <UsernameSetupPage onComplete={handleUsernameSetupComplete} />
      </Suspense>
    )
  }

  return <Outlet />
}

function PublicRoute() {
  const { isAuthenticated, loading, user } = useAuthStore()
  const [roleChecked, setRoleChecked] = useState(false)
  const [redirectTo, setRedirectTo] = useState<string>('/home')

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setRoleChecked(false)
      return
    }
    supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        setRedirectTo(data?.is_admin === true ? '/admin' : '/home')
        setRoleChecked(true)
      })
  }, [isAuthenticated, user])

  if (loading || (isAuthenticated && !roleChecked)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#080B12]">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  return <Outlet />
}

function AdminProtectedRoute() {
  const { isAuthenticated, loading, user } = useAuthStore()
  const [adminChecked, setAdminChecked] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!user || loading) return
    supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        setIsAdmin(data?.is_admin === true)
        setAdminChecked(true)
      })
  }, [user, loading])

  if (loading || (isAuthenticated && !adminChecked)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#080B12]">
        <Loader2 className="size-6 animate-spin text-white/40" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />
  }

  if (!isAdmin) {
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

          <Route path="/legal/terms" element={<TermsPage />} />
          <Route path="/legal/privacy" element={<PrivacyPage />} />

          <Route element={<AdminProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/users" element={<AdminUsersListPage />} />
              <Route path="/admin/users/:id" element={<AdminUserDetailPage />} />
              <Route path="/admin/ai" element={<AdminAiUsagePage />} />
              <Route path="/admin/codes" element={<AdminCodesPage />} />
              <Route path="/admin/referrals" element={<AdminReferralsPage />} />
              <Route path="/admin/announcements" element={<AdminAnnouncementsPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/session/new" element={<NewSessionPage />} />
              <Route path="/session/:id" element={<SessionDetailPage />} />
              <Route path="/session/:id/edit" element={<EditSessionPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/discover/session/:id" element={<SharedSessionDetailPage />} />
              <Route path="/user/:username" element={<PublicProfilePage />} />
              <Route path="/user/:username/followers" element={<FollowersPage />} />
              <Route path="/user/:username/following" element={<FollowingPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/tools" element={<ToolsPage />} />
              <Route path="/tools/timer" element={<TimerPage />} />
              <Route path="/stats" element={<StatsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/profile/weight" element={<WeightPage />} />
              <Route path="/profile/competitions" element={<CompetitionsPage />} />
              <Route path="/profile/competitions/new" element={<NewCompetitionPage />} />
              <Route path="/profile/competitions/:id" element={<CompetitionDetailPage />} />
              <Route path="/profile/competitions/:id/edit" element={<EditCompetitionPage />} />
              <Route path="/profile/game-plan" element={<GamePlanPage />} />
              <Route path="/profile/bug-report" element={<BugReportPage />} />
              <Route path="/ai/insights" element={<AiInsightsPage />} />
              <Route path="/upgrade" element={<UpgradePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </I18nProvider>
  )
}
