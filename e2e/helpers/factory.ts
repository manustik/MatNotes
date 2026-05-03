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
