import { request } from '@playwright/test'

const API_URL = process.env.PLAYWRIGHT_API_URL || 'http://localhost:3001/api/v1'
const SECRET  = process.env.E2E_FACTORY_SECRET || ''

export interface Credentials {
  admin: { email: string; password: string; id: string }
  user:  { email: string; password: string; id: string }
}

let cachedCreds: Credentials | null = null

function ensureSecret() {
  if (!SECRET) {
    throw new Error(
      'E2E_FACTORY_SECRET env var is not set. Copy it from backend/.env and prepend it before running playwright.',
    )
  }
}

export async function resetFactory(): Promise<void> {
  ensureSecret()
  const ctx = await request.newContext()
  const res = await ctx.post(`${API_URL}/test/factory/reset`, {
    headers: { 'X-E2E-Factory-Secret': SECRET },
  })
  if (!res.ok()) {
    throw new Error(`Factory reset failed: ${res.status()} ${await res.text()}`)
  }
  await ctx.dispose()
}

export async function getCredentials(): Promise<Credentials> {
  if (cachedCreds) return cachedCreds
  ensureSecret()
  const ctx = await request.newContext()
  const res = await ctx.get(`${API_URL}/test/factory/credentials`, {
    headers: { 'X-E2E-Factory-Secret': SECRET },
  })
  if (!res.ok()) {
    throw new Error(`Get credentials failed: ${res.status()} ${await res.text()}`)
  }
  cachedCreds = (await res.json()) as Credentials
  await ctx.dispose()
  return cachedCreds
}

/**
 * Creates an announcement directly via service_role, bypassing the admin
 * UI form validation. Useful for seeding edge-case states (e.g. expired,
 * targeting-only-pro) that the form does not let you build manually.
 */
export async function seedAnnouncement(input: {
  title: string
  body: string
  target_tier?: 'all' | 'free' | 'pro' | 'trial'
  target_country?: string | null
  expires_at?: string | null
  is_active?: boolean
  icon?: string | null
  color?: 'info' | 'success' | 'warning' | 'danger'
  cta_label?: string | null
  cta_url?: string | null
}) {
  ensureSecret()
  const ctx = await request.newContext()
  const res = await ctx.post(`${API_URL}/test/factory/announcement`, {
    headers: { 'X-E2E-Factory-Secret': SECRET, 'Content-Type': 'application/json' },
    data: input,
  })
  if (!res.ok()) {
    throw new Error(`seedAnnouncement failed: ${res.status()} ${await res.text()}`)
  }
  const ann = await res.json()
  await ctx.dispose()
  return ann
}

/**
 * Set fields on the e2e regular user's profile (e.g. country, trial state).
 */
export async function setUserProfile(input: {
  country?: string | null
  trial_active?: boolean
}) {
  ensureSecret()
  const ctx = await request.newContext()
  const res = await ctx.post(`${API_URL}/test/factory/user-profile`, {
    headers: { 'X-E2E-Factory-Secret': SECRET, 'Content-Type': 'application/json' },
    data: input,
  })
  if (!res.ok()) {
    throw new Error(`setUserProfile failed: ${res.status()} ${await res.text()}`)
  }
  await ctx.dispose()
}
