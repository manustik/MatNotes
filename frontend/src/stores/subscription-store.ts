import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface SubscriptionState {
  tier: 'free' | 'pro'
  aiUsesThisMonth: number
  aiLimit: number
  loading: boolean
  isPro: boolean
  loadSubscription: () => Promise<void>
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  tier: 'free',
  aiUsesThisMonth: 0,
  aiLimit: 1,
  loading: false,
  isPro: false,

  loadSubscription: async () => {
    set({ loading: true })
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data } = await supabase
        .from('profiles')
        .select('subscription_tier, ai_uses_this_month')
        .eq('id', user.id)
        .single()

      if (data) {
        const tier = data.subscription_tier || 'free'
        set({
          tier,
          aiUsesThisMonth: data.ai_uses_this_month ?? 0,
          aiLimit: tier === 'pro' ? Infinity : 1,
          isPro: tier === 'pro',
        })
      }
    } catch (err) {
      console.error('Failed to load subscription:', err)
    } finally {
      set({ loading: false })
    }
  },
}))
