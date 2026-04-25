import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Check, Crown, Sparkles, Zap } from 'lucide-react'
import { useSubscriptionStore } from '@/stores/subscription-store'
import { useTranslation } from '@/lib/i18n'
import { apiFetch } from '@/lib/api'

const FREE_FEATURES = [
  { key: 'sessions', label: 'Unlimited sessions' },
  { key: 'techniques', label: 'All 147 techniques' },
  { key: 'stats', label: 'Full statistics' },
  { key: 'timer', label: 'Round timer' },
  { key: 'summary', label: 'Weekly summary' },
  { key: 'ai', label: '1 AI analysis/month' },
  { key: 'tips', label: 'Generic session tips' },
  { key: 'photos', label: '1 photo per session' },
]

const PRO_FEATURES = [
  { key: 'everything', label: 'Everything in Free' },
  { key: 'ai', label: 'Unlimited AI Coach' },
  { key: 'tips', label: 'Personalized post-session tips' },
  { key: 'daily', label: 'Daily training suggestions' },
  { key: 'sparring', label: 'Sparring pattern analysis' },
  { key: 'photos', label: '5 photos per session' },
  { key: 'trial', label: '3-day free trial' },
  { key: 'support', label: 'Priority support' },
]

export default function UpgradePage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { isPro, isTrialing, trialDaysLeft, loading, loadSubscription } = useSubscriptionStore()

  useEffect(() => {
    loadSubscription()
  }, [loadSubscription])

  const handleUpgrade = async () => {
    try {
      const { url } = await apiFetch<{ url: string }>('/stripe/create-checkout', {
        method: 'POST',
        body: JSON.stringify({ returnUrl: window.location.origin + '/home' }),
      })
      if (url) window.location.href = url
    } catch (err) {
      console.error('Failed to create checkout:', err)
    }
  }

  const handleManage = async () => {
    try {
      const { url } = await apiFetch<{ url: string }>('/stripe/create-portal', {
        method: 'POST',
        body: JSON.stringify({ returnUrl: window.location.origin + '/profile' }),
      })
      if (url) window.location.href = url
    } catch (err) {
      console.error('Failed to open portal:', err)
    }
  }

  return (
    <div className="pb-28 pt-2">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex items-center gap-3"
      >
        <button
          onClick={() => navigate(-1)}
          className="flex size-9 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03] text-white/60 transition-colors active:bg-white/[0.08]"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex items-center gap-2">
          <Crown className="size-5 text-[#A78BFA]/70" />
          <h1 className="font-heading text-lg font-semibold text-white">
            {t('upgrade.title' as any)}
          </h1>
        </div>
      </motion.div>

      {/* Trial banner */}
      {isTrialing && !loading && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-6 rounded-[14px] border border-[#A78BFA]/15 p-4 text-center"
          style={{
            background: 'linear-gradient(135deg, rgba(167,139,250,0.08) 0%, rgba(139,92,246,0.04) 100%)',
          }}
        >
          <Sparkles className="mx-auto mb-2 size-5 text-[#A78BFA]/60" />
          <p className="text-sm font-semibold text-white">
            {t('trial.endsIn' as any, { count: trialDaysLeft })}
          </p>
        </motion.div>
      )}

      {/* Pro banner when already subscribed */}
      {isPro && !loading && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-6 rounded-[14px] border border-[#A78BFA]/20 bg-[#A78BFA]/[0.06] p-6 text-center"
        >
          <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-[#A78BFA]/[0.1]">
            <Crown className="size-7 text-[#A78BFA]" />
          </div>
          <p className="text-lg font-semibold text-white">You're on Pro!</p>
          <p className="mt-1 text-sm text-white/40">
            You have access to all features.
          </p>
          <button
            onClick={handleManage}
            className="mt-4 rounded-xl border border-white/[0.15] bg-white/[0.12] px-6 py-2.5 text-sm font-medium text-white transition-colors active:bg-white/[0.18]"
          >
            {t('upgrade.manageBtn' as any)}
          </button>
        </motion.div>
      )}

      {/* Pricing cards */}
      <div className="space-y-4">
        {/* Free tier */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {t('upgrade.free' as any)}
            </h2>
            {!isPro && (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/30">
                {t('upgrade.currentPlan' as any)}
              </span>
            )}
          </div>
          <div className="space-y-2.5">
            {FREE_FEATURES.map((feature) => (
              <div key={feature.key} className="flex items-center gap-2.5">
                <Check className="size-3.5 text-white/20" />
                <span className="text-sm text-white/50">{feature.label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Pro tier */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-[14px] border border-[#A78BFA]/20 bg-white/[0.03] p-5"
        >
          <div className="mb-1 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-[#A78BFA]/60" />
              <h2 className="text-base font-semibold text-white">
                {t('upgrade.pro' as any)}
              </h2>
            </div>
            {isPro && (
              <span className="rounded-full border border-[#A78BFA]/20 bg-[#A78BFA]/[0.08] px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A78BFA]">
                {t('upgrade.currentPlan' as any)}
              </span>
            )}
          </div>
          <div className="mb-4 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-white">4.99€</span>
            <span className="text-sm text-white/30">{t('upgrade.perMonth' as any)}</span>
          </div>

          <div className="mb-5 space-y-2.5">
            {PRO_FEATURES.map((feature) => (
              <div key={feature.key} className="flex items-center gap-2.5">
                <Zap className="size-3.5 text-[#A78BFA]/50" />
                <span className="text-sm text-white/70">{feature.label}</span>
              </div>
            ))}
          </div>

          {!isPro && (
            <button
              onClick={handleUpgrade}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.15] bg-white/[0.12] px-6 py-3 text-sm font-medium text-white transition-colors active:bg-white/[0.18]"
            >
              <Crown className="size-4 text-[#A78BFA]" />
              {isTrialing ? t('trial.keepPro' as any) : t('upgrade.upgradeBtn' as any)}
            </button>
          )}
        </motion.div>
      </div>
    </div>
  )
}
