import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Loader2, Eye, EyeOff, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useTranslation } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function FloatingOrbs() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute -left-10 -top-10 size-64 rounded-full bg-white/[0.02]" />
      <div className="absolute -bottom-10 -right-10 size-52 rounded-full bg-white/[0.015]" />
    </div>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const signIn = useAuthStore((s) => s.signIn)
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle)
  const { t } = useTranslation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await signIn(email, password)
      navigate('/home', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.signInFailed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[#080B12] px-6">
      <FloatingOrbs />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-full max-w-sm"
      >
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-10 text-center"
        >
          <div className="mb-3 flex items-center justify-center">
            <img src="/icon.png" alt="MatNotes" className="size-16 rounded-2xl" />
          </div>
          <h1
            className="text-4xl font-bold tracking-tight text-white"
            style={{ fontFamily: "'Outfit Variable', sans-serif" }}
          >
            MatNotes
          </h1>
          <p className="mt-2 text-sm text-white/50">{t('auth.subtitle')}</p>
        </motion.div>

        {/* Form */}
        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          onSubmit={handleSubmit}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-sm font-medium text-white/70">
              {t('auth.email')}
            </label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="h-12 rounded-xl border-white/[0.08] bg-white/[0.04] text-white placeholder:text-white/40 focus-visible:border-white/20 focus-visible:ring-1 focus-visible:ring-white/20"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="text-sm font-medium text-white/70">
              {t('auth.password')}
            </label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="h-12 rounded-xl border-white/[0.08] bg-white/[0.04] pr-11 text-white placeholder:text-white/40 focus-visible:border-white/20 focus-visible:ring-1 focus-visible:ring-white/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 transition-colors hover:text-white/70"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </div>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="flex items-center justify-between rounded-lg bg-red-500/10 px-3 py-2"
            >
              <p className="text-sm text-red-400">{error}</p>
              <button
                type="button"
                onClick={() => setError('')}
                className="ml-2 shrink-0 text-red-400/60 transition-colors hover:text-red-400"
              >
                <X className="size-4" />
              </button>
            </motion.div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="mt-1 h-12 w-full rounded-xl border border-white/[0.12] bg-white/[0.10] text-[15px] font-semibold text-white transition-transform hover:bg-white/[0.15] active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                <span>{t('auth.signingIn')}</span>
              </span>
            ) : (
              t('auth.signIn')
            )}
          </Button>
        </motion.form>

        {/* Forgot password */}
        <div className="mt-4 text-center">
          <Link to="/auth/forgot-password" className="text-xs text-white/30 hover:text-white/50">
            {t('auth.forgotPassword')}
          </Link>
        </div>

        {/* Divider */}
        <div className="my-10 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/[0.10]" />
          <span className="text-xs text-white/25">{t('auth.or')}</span>
          <div className="h-px flex-1 bg-white/[0.10]" />
        </div>

        {/* Google login */}
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/[0.1] bg-white/[0.06] text-[15px] font-medium text-white transition-colors hover:bg-white/[0.10] active:scale-[0.98]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          {t('auth.continueWithGoogle')}
        </button>

        {/* Second divider */}
        <div className="my-10 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/[0.10]" />
          <span className="text-xs text-white/25">{t('auth.or')}</span>
          <div className="h-px flex-1 bg-white/[0.10]" />
        </div>

        {/* Register link */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-center text-sm text-white/40"
        >
          {t('auth.noAccount')}{' '}
          <Link to="/auth/register" className="font-medium text-white/60 hover:text-white/80">
            {t('auth.createOne')}
          </Link>
        </motion.p>

        {/* Legal links */}
        <p className="mt-8 text-center text-[11px] text-white/20">
          <Link to="/legal/terms" className="hover:text-white/40">{t('legal.terms')}</Link>
          {' · '}
          <Link to="/legal/privacy" className="hover:text-white/40">{t('legal.privacy')}</Link>
        </p>
      </motion.div>
    </div>
  )
}
