import { test, expect } from '@playwright/test'
import { loginAsAdmin, loginAsUser } from '../helpers/auth'
import { resetFactory } from '../helpers/factory'

const ANN_TITLE = 'E2E Test Anuncio'
const ANN_BODY  = 'Este anuncio se crea desde Playwright para validar el flujo end-to-end.'

test.describe('Announcements — admin & user flow', () => {
  test.beforeEach(async () => {
    // Wipe any leftover from a previous failed test run
    await resetFactory()
  })

  test.afterAll(async () => {
    // Final cleanup so we don't leave the e2e admin polluting metrics
    await resetFactory()
  })

  test('admin: login lands on /admin and sees Anuncios in the sidebar', async ({ page }) => {
    await loginAsAdmin(page)

    // Sidebar item is "Anuncios"
    const navLink = page.getByRole('link', { name: 'Anuncios' })
    await expect(navLink).toBeVisible()

    // Click it → URL changes
    await navLink.click()
    await expect(page).toHaveURL(/\/admin\/announcements/)
    await expect(page.getByRole('heading', { name: 'Anuncios' })).toBeVisible()
  })

  test('admin: creates an announcement and it appears in the list', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')

    // Empty state
    await expect(page.getByText(/aún no hay anuncios/i)).toBeVisible()

    // Open create modal
    await page.getByRole('button', { name: /nuevo anuncio/i }).first().click()
    await expect(page.getByRole('heading', { name: /nuevo anuncio/i })).toBeVisible()

    // Fill form
    await page.getByPlaceholder(/¡Nuevo código de descuento!/).fill(ANN_TITLE)
    await page.getByPlaceholder(/Usa BIENVENIDO/).fill(ANN_BODY)

    // Submit
    await page.getByRole('button', { name: /publicar/i }).click()

    // Card appears
    await expect(page.getByText(ANN_TITLE)).toBeVisible({ timeout: 5000 })
    await expect(page.getByText(ANN_BODY)).toBeVisible()
  })

  test('user: sees the active banner after login', async ({ page, browser }) => {
    // Pre-create the announcement as admin in a separate context
    const adminCtx = await browser.newContext()
    const adminPage = await adminCtx.newPage()
    await loginAsAdmin(adminPage)
    await createAnnouncement(adminPage, ANN_TITLE, ANN_BODY)
    await adminCtx.close()

    // Now login as user → banner should appear
    await loginAsUser(page)

    const banner = page.locator('[role="alert"], div').filter({ hasText: ANN_TITLE }).first()
    await expect(banner).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(ANN_BODY)).toBeVisible()
  })

  test('user: dismisses the banner and it does not reappear after reload', async ({ page, browser }) => {
    // Pre-create
    const adminCtx = await browser.newContext()
    const adminPage = await adminCtx.newPage()
    await loginAsAdmin(adminPage)
    await createAnnouncement(adminPage, ANN_TITLE, ANN_BODY)
    await adminCtx.close()

    await loginAsUser(page)

    // Dismiss with the X
    const dismissBtn = page.getByRole('button', { name: /cerrar/i }).first()
    await expect(dismissBtn).toBeVisible({ timeout: 10_000 })
    await dismissBtn.click()

    // Banner should disappear from DOM
    await expect(page.getByText(ANN_BODY)).not.toBeVisible({ timeout: 3000 })

    // Reload — should not come back
    await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(ANN_BODY)).not.toBeVisible()
  })

  test('user: dismissed announcement still shows in the bell history', async ({ page, browser }) => {
    // Pre-create
    const adminCtx = await browser.newContext()
    const adminPage = await adminCtx.newPage()
    await loginAsAdmin(adminPage)
    await createAnnouncement(adminPage, ANN_TITLE, ANN_BODY)
    await adminCtx.close()

    await loginAsUser(page)

    // Dismiss
    const dismissBtn = page.getByRole('button', { name: /cerrar/i }).first()
    await dismissBtn.click()
    await expect(page.getByText(ANN_BODY)).not.toBeVisible({ timeout: 3000 })

    // Open bell
    await page.goto('/notifications')

    // Anuncios section + the dismissed announcement
    await expect(page.getByText(/^Anuncios$/)).toBeVisible()
    await expect(page.getByText(ANN_TITLE)).toBeVisible()
    await expect(page.getByText(ANN_BODY)).toBeVisible()
  })
})

async function createAnnouncement(page: any, title: string, body: string) {
  await page.goto('/admin/announcements')
  await page.getByRole('button', { name: /nuevo anuncio/i }).first().click()
  await page.getByPlaceholder(/¡Nuevo código de descuento!/).fill(title)
  await page.getByPlaceholder(/Usa BIENVENIDO/).fill(body)
  await page.getByRole('button', { name: /publicar/i }).click()
  // Wait for the card to appear → modal closed + list updated
  await expect(page.getByText(title)).toBeVisible({ timeout: 5000 })
}
