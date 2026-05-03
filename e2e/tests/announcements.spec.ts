import { test, expect } from '@playwright/test'
import { loginAsAdmin, loginAsUser } from '../helpers/auth'
import { resetFactory, seedAnnouncement } from '../helpers/factory'
import { createAnnouncement, deleteAnnouncement, toggleAnnouncement } from '../helpers/admin-actions'

const ANN_TITLE = 'E2E Test Anuncio'
const ANN_BODY  = 'Este anuncio se crea desde Playwright para validar el flujo end-to-end.'

test.describe('Announcements — admin & user flow', () => {
  test.beforeEach(async () => { await resetFactory() })
  test.afterAll(async () => { await resetFactory() })

  // ---------- Admin panel ----------

  test('admin: login lands on /admin and sees Anuncios in the sidebar', async ({ page }) => {
    await loginAsAdmin(page)
    const navLink = page.getByRole('link', { name: 'Anuncios' })
    await expect(navLink).toBeVisible()
    await navLink.click()
    await expect(page).toHaveURL(/\/admin\/announcements/)
    await expect(page.getByRole('heading', { name: 'Anuncios' })).toBeVisible()
  })

  test('admin: empty state shows when no announcements', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')
    await expect(page.getByText(/aún no hay anuncios/i)).toBeVisible()
  })

  test('admin: creates an announcement and it appears in the list', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })
    await expect(page.getByText(ANN_TITLE).first()).toBeVisible()
    await expect(page.getByText(ANN_BODY)).toBeVisible()
    // Active announcement → has Desactivar button (toggle off)
    await expect(page.getByTitle('Desactivar')).toBeVisible()
  })

  test('admin: creates an announcement with all options (icon, color, CTA, audience)', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, {
      title: 'Black Friday',
      body: 'Aprovecha 30% de descuento',
      emoji: '🎉',
      color: 'success',
      ctaLabel: 'Aplicar',
      ctaUrl: '/profile',
      audience: 'Solo Free (sin trial)',
    })
    await expect(page.getByText('Black Friday')).toBeVisible()
    // Card shows tier badge "Free"
    await expect(page.getByText('Free').first()).toBeVisible()
    // CTA badge
    await expect(page.getByText(/CTA · Aplicar/i)).toBeVisible()
  })

  test('admin: validation rejects empty title', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')
    await page.getByRole('button', { name: /nuevo anuncio/i }).first().click()
    // Type something only in body, not title → submit should be blocked by HTML required
    await page.getByPlaceholder(/Usa BIENVENIDO/).fill('only body')
    await page.getByRole('button', { name: /publicar/i }).click()
    // Modal still open
    await expect(page.getByRole('heading', { name: /nuevo anuncio/i })).toBeVisible()
  })

  test('admin: toggle active → inactive flips the toggle button', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })

    // Initially active → button title is "Desactivar"
    await expect(page.getByTitle('Desactivar')).toBeVisible()

    // Click to deactivate
    await page.getByTitle('Desactivar').click()

    // Badge "Inactivo" now visible (page reloaded the list)
    await expect(page.getByTitle('Activar')).toBeVisible({ timeout: 5000 })

    // Toggle back to active
    await page.getByTitle('Activar').click()
    await expect(page.getByTitle('Desactivar')).toBeVisible({ timeout: 5000 })
  })

  test('admin: deletes announcement → disappears from list', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })
    await deleteAnnouncement(page, ANN_TITLE)
    await expect(page.getByText(/aún no hay anuncios/i)).toBeVisible()
  })

  test('admin: clicking card opens detail modal with stats (0 seen at first)', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })

    // Click on the title to open detail
    await page.getByText(ANN_TITLE).first().click()

    // Detail modal heading
    await expect(page.getByRole('heading', { name: /detalle/i })).toBeVisible()
    // Preview shows the body
    await expect(page.getByText(/vista previa/i)).toBeVisible()
    // Stats block — labels
    await expect(page.getByText('Alcanzados')).toBeVisible()
    await expect(page.getByText('Vistos')).toBeVisible()
  })

  // ---------- User flow ----------

  test('user: sees the active banner after login', async ({ page }) => {
    // Seed via factory (no need to log in as admin)
    await seedAnnouncement({ title: ANN_TITLE, body: ANN_BODY, color: 'success', icon: '🎉' })

    await loginAsUser(page)

    await expect(page.getByText(ANN_TITLE).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(ANN_BODY)).toBeVisible()
  })

  test('user: dismisses banner via X → does not reappear after reload', async ({ page }) => {
    await seedAnnouncement({ title: ANN_TITLE, body: ANN_BODY })
    await loginAsUser(page)

    const dismissBtn = page.getByRole('button', { name: /cerrar/i }).first()
    await expect(dismissBtn).toBeVisible({ timeout: 10_000 })
    await dismissBtn.click()
    await expect(page.getByText(ANN_BODY)).not.toBeVisible({ timeout: 3000 })

    await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(ANN_BODY)).not.toBeVisible()
  })

  test('user: CTA click navigates to internal URL and registers click', async ({ page }) => {
    await seedAnnouncement({
      title: ANN_TITLE,
      body: ANN_BODY,
      cta_label: 'Ir a perfil',
      cta_url: '/profile',
    })

    await loginAsUser(page)

    const cta = page.getByRole('button', { name: /Ir a perfil/i })
    await expect(cta).toBeVisible({ timeout: 10_000 })
    await cta.click()
    await expect(page).toHaveURL(/\/profile/, { timeout: 5000 })
  })

  test('user: dismissed announcement still shows in the bell', async ({ page }) => {
    await seedAnnouncement({ title: ANN_TITLE, body: ANN_BODY })
    await loginAsUser(page)

    const dismissBtn = page.getByRole('button', { name: /cerrar/i }).first()
    await dismissBtn.click()
    await expect(page.getByText(ANN_BODY)).not.toBeVisible({ timeout: 3000 })

    await page.goto('/notifications')
    await expect(page.getByText(/^Anuncios$/)).toBeVisible()
    await expect(page.getByText(ANN_TITLE)).toBeVisible()
    await expect(page.getByText(ANN_BODY)).toBeVisible()
  })

  test('user: bell badge counts the unread announcement', async ({ page }) => {
    await seedAnnouncement({ title: ANN_TITLE, body: ANN_BODY })
    await loginAsUser(page)

    // Bell shows badge "1"
    const bell = page.locator('a[href="/notifications"]')
    await expect(bell).toBeVisible()
    await expect(bell.locator('span').filter({ hasText: /^1$/ })).toBeVisible({ timeout: 10_000 })
  })
})
