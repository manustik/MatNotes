import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { AtSign, Check, X, Loader2 } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useProfileStore } from '@/stores/profile-store'
import { useTranslation } from '@/lib/i18n'
import { LocationSelector } from '@/components/location-selector'

interface UsernameSetupPageProps {
  onComplete: () => void
}

export default function UsernameSetupPage({ onComplete }: UsernameSetupPageProps) {
  const { user } = useAuthStore()
  const { updateSocialProfile, checkUsernameAvailable } = useProfileStore()
  const { t } = useTranslation()

  const [username, setUsername] = useState('')
  const [country, setCountry] = useState<string | null>(null)
  const [city, setCity] = useState<string | null>(null)
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle')
  const [saving, setSaving] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null)

  const usernameRegex = /^[a-z0-9_]{3,30}$/

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    const cleaned = username.toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (cleaned !== username) {
      setUsername(cleaned)
      return
    }

    if (!username || username.length < 3) {
      setUsernameStatus(username.length > 0 ? 'invalid' : 'idle')
      return
    }

    if (!usernameRegex.test(username)) {
      setUsernameStatus('invalid')
      return
    }

    setUsernameStatus('checking')
    debounceRef.current = setTimeout(async () => {
      const available = await checkUsernameAvailable(username)
      setUsernameStatus(available ? 'available' : 'taken')
    }, 400)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [username, checkUsernameAvailable])

  const canSubmit = usernameStatus === 'available' && !saving

  const handleSubmit = async () => {
    if (!canSubmit || !user) return
    setSaving(true)

    const updates: { username: string; country?: string | null; city?: string | null } = { username }
    updates.country = country
    updates.city = city

    const success = await updateSocialProfile(updates)
    if (success) {
      onComplete()
    }
    setSaving(false)
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#080B12] px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm"
      >
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-white/[0.06]">
            <AtSign className="size-8 text-white/60" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {t('username.setupTitle' as any)}
          </h1>
          <p className="mt-2 text-sm text-white/50">
            {t('username.setupSubtitle' as any)}
          </p>
        </div>

        {/* Username field */}
        <div className="mb-4">
          <label className="mb-1.5 block text-xs font-medium text-white/40">
            {t('username.label' as any)} *
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-white/30">@</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              placeholder={t('username.placeholder' as any)}
              maxLength={30}
              autoFocus
              className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] py-3 pl-8 pr-10 text-sm text-white placeholder:text-white/20 focus:border-white/20 focus:outline-none"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {usernameStatus === 'checking' && (
                <Loader2 className="size-4 animate-spin text-white/30" />
              )}
              {usernameStatus === 'available' && (
                <Check className="size-4 text-emerald-400" />
              )}
              {usernameStatus === 'taken' && (
                <X className="size-4 text-red-400" />
              )}
              {usernameStatus === 'invalid' && username.length > 0 && (
                <X className="size-4 text-amber-400" />
              )}
            </div>
          </div>
          {usernameStatus === 'taken' && (
            <p className="mt-1 text-xs text-red-400">{t('username.taken' as any)}</p>
          )}
          {usernameStatus === 'invalid' && username.length > 0 && (
            <p className="mt-1 text-xs text-amber-400">{t('username.invalidFormat' as any)}</p>
          )}
        </div>

        {/* Location (optional) */}
        <div className="mb-6">
          <p className="mb-1 text-xs text-white/30">{t('username.cityHint' as any)}</p>
          <LocationSelector
            country={country}
            city={city}
            onChangeCountry={setCountry}
            onChangeCity={setCity}
          />
        </div>

        {/* Submit */}
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="w-full rounded-xl bg-white/90 py-3 text-sm font-semibold text-[#080B12] transition-opacity disabled:opacity-30"
        >
          {saving ? (
            <Loader2 className="mx-auto size-4 animate-spin" />
          ) : (
            t('common.continue' as any)
          )}
        </motion.button>
      </motion.div>
    </div>
  )
}
