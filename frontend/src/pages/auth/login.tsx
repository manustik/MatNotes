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
          <span className="text-xs text-white/25">{t('common.or')}</span>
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
