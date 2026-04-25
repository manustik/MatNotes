import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface SubscriptionState {
  tier: 'free' | 'pro'
  trialEndsAt: string | null
  aiUsesThisMonth: number
  aiLimit: number
  loading: boolean
  isPro: boolean
  isTrialing: boolean
  trialDaysLeft: number
  loadSubscription: () => Promise<void>
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  tier: 'free',
  trialEndsAt: null,
  aiUsesThisMonth: 0,
  aiLimit: 1,
  loading: false,
  isPro: false,
  isTrialing: false,
  trialDaysLeft: 0,

  loadSubscription: async () => {
    set({ loading: true })
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data } = await supabase
        .from('profiles')
        .select('subscription_tier, ai_uses_this_month, trial_ends_at, subscription_expires_at')
        .eq('id', user.id)
        .single()

      if (data) {
        const tier = data.subscription_tier || 'free'
        const trialEndsAt = data.trial_ends_at || null
        const expiresAt = data.subscription_expires_at || null
        const trialActive = tier === 'free' && !!trialEndsAt && new Date(trialEndsAt) > new Date()
        // User still has Pro if subscription hasn't expired yet (cancelled but paid until end of period)
        const paidUntilActive = tier === 'free' && !!expiresAt && new Date(expiresAt) > new Date()
        const trialDaysLeft = trialActive
          ? Math.max(0, Math.ceil((new Date(trialEndsAt!).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
          : 0

        set({
          tier,
          trialEndsAt,
          aiUsesThisMonth: data.ai_uses_this_month ?? 0,
          aiLimit: tier === 'pro' || trialActive || paidUntilActive ? Infinity : 1,
          isPro: tier === 'pro' || trialActive || paidUntilActive,
          isTrialing: trialActive,
          trialDaysLeft,
        })
      }
    } catch (err) {
      console.error('Failed to load subscription:', err)
    } finally {
      set({ loading: false })
    }
  },
}))
