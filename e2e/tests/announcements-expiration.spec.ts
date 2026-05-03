import { test, expect } from '@playwright/test'
import { loginAsUser } from '../helpers/auth'
import { resetFactory, seedAnnouncement } from '../helpers/factory'

const TITLE_EXPIRED = 'E2E Anuncio expirado'
const TITLE_FUTURE  = 'E2E Anuncio futuro'
const TITLE_FOREVER = 'E2E Anuncio sin caducidad'

test.describe('Announcements — expiration', () => {
  test.beforeEach(async () => { await resetFactory() })
  test.afterAll(async () => { await resetFactory() })

  test('anuncio con expires_at en el pasado → user NO lo ve', async ({ page }) => {
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // ayer
    await seedAnnouncement({
      title: TITLE_EXPIRED,
      body: 'Este anuncio caducó ayer',
      expires_at: past,
    })
    await loginAsUser(page)
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(TITLE_EXPIRED)).not.toBeVisible()
  })

  test('anuncio con expires_at en el futuro → user SÍ lo ve', async ({ page }) => {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // dentro de 7 días
    await seedAnnouncement({
      title: TITLE_FUTURE,
      body: 'Este anuncio está vigente',
      expires_at: future,
    })
    await loginAsUser(page)
    await expect(page.getByText(TITLE_FUTURE).first()).toBeVisible({ timeout: 10_000 })
  })

  test('anuncio sin caducidad → user SÍ lo ve', async ({ page }) => {
    await seedAnnouncement({
      title: TITLE_FOREVER,
      body: 'Este anuncio no caduca nunca',
      expires_at: null,
    })
    await loginAsUser(page)
    await expect(page.getByText(TITLE_FOREVER).first()).toBeVisible({ timeout: 10_000 })
  })

  test('anuncio expirado tampoco aparece en la campana', async ({ page }) => {
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    await seedAnnouncement({
      title: TITLE_EXPIRED,
      body: 'Caducado',
      expires_at: past,
    })
    await loginAsUser(page)
    await page.goto('/notifications')
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(TITLE_EXPIRED)).not.toBeVisible()
  })

  test('anuncio inactivo (is_active=false) → user NO lo ve', async ({ page }) => {
    await seedAnnouncement({
      title: 'E2E Anuncio inactivo',
      body: 'Aún no publicado',
      is_active: false,
    })
    await loginAsUser(page)
    await page.waitForLoadState('networkidle')
    await expect(page.getByText('E2E Anuncio inactivo')).not.toBeVisible()
  })
})
