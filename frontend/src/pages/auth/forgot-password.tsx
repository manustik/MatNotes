import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Mail, Loader2, CheckCircle2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useTranslation } from '@/lib/i18n'

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!email) {
      setError(t('auth.emailRequired'))
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      })
      if (error) throw error
      setSent(true)
    } catch (e: any) {
      setError(e?.message ?? t('auth.resetFailed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#080B12]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-sm px-6"
      >
        {sent ? (
          <div className="flex flex-col items-center text-center">
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="mb-5 flex size-16 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-500/20"
            >
              <CheckCircle2 className="size-8 text-emerald-400" />
            </motion.div>
            <h1 className="mb-2 font-heading text-xl font-bold text-white">
              {t('auth.checkEmail')}
            </h1>
            <p className="mb-8 text-sm leading-relaxed text-white/40">
              {t('auth.resetEmailSent')}
            </p>
            <Link
              to="/auth/login"
              className="text-sm font-medium text-white/50 transition-colors hover:text-white/70"
            >
              ← {t('auth.backToLogin')}
            </Link>
          </div>
        ) : (
          <>
            <Link
              to="/auth/login"
              className="mb-8 flex items-center gap-2 text-sm text-white/40 transition-colors hover:text-white/60"
            >
              <ArrowLeft className="size-4" />
              {t('auth.backToLogin')}
            </Link>

            <div className="mb-8">
              <h1 className="mb-2 font-heading text-2xl font-bold text-white">
                {t('auth.forgotPassword')}
              </h1>
              <p className="text-sm text-white/40">
                {t('auth.forgotPasswordSub')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-white/50">
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/20" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-12 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] pl-11 pr-4 text-sm text-white placeholder:text-white/25 focus:border-white/20 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/20"
                  />
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="rounded-lg bg-red-500/10 px-4 py-2.5 text-xs text-red-400"
                >
                  {error}
                </motion.div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.08] text-sm font-semibold text-white backdrop-blur-xl transition-colors active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {t('common.loading')}
                  </>
                ) : (
                  t('auth.sendResetLink')
                )}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  )
}
