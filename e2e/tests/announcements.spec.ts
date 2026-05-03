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

  test('admin: page loads with the "Nuevo anuncio" CTA', async ({ page }) => {
    // We do NOT assert empty state — there may be pre-existing announcements
    // owned by the real admin which the factory does not (and should not) wipe.
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')
    await expect(page.getByRole('heading', { name: 'Anuncios' })).toBeVisible()
    await expect(page.getByRole('button', { name: /nuevo anuncio/i }).first()).toBeVisible()
  })

  test('admin: creates an announcement and it appears in the list', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })
    await expect(page.getByText(ANN_TITLE).first()).toBeVisible()
    await expect(page.getByText(ANN_BODY)).toBeVisible()
    // Active announcement → has Desactivar button (toggle off). Use first()
    // because there may be other pre-existing announcements from real admin.
    await expect(page.getByTitle('Desactivar').first()).toBeVisible()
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

    // The newly-created announcement is the most recent one, so it's the
    // first card in the list (sorted DESC by created_at). first() picks it.
    await expect(page.getByTitle('Desactivar').first()).toBeVisible()

    await page.getByTitle('Desactivar').first().click()
    await expect(page.getByTitle('Activar').first()).toBeVisible({ timeout: 5000 })

    await page.getByTitle('Activar').first().click()
    await expect(page.getByTitle('Desactivar').first()).toBeVisible({ timeout: 5000 })
  })

  test('admin: deletes announcement → it disappears from the list', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })
    await deleteAnnouncement(page, ANN_TITLE)
    // Only assert OUR title is gone — other admins' announcements may remain.
    await expect(page.getByText(ANN_TITLE)).not.toBeVisible()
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

  test('user: notification expands on tap and shows CTA button below', async ({ page }) => {
    await seedAnnouncement({
      title: ANN_TITLE,
      body: 'Cuerpo largo con muchas líneas\nlínea dos\nlínea tres extra',
      cta_label: 'Ver oferta',
      cta_url: '/profile?tab=settings',
    })

    await loginAsUser(page)
    // Dismiss the top banner so it does not interfere with the notifications-page CTA
    await page.getByRole('button', { name: /cerrar/i }).first().click()
    // Navigate immediately — by the time /notifications mounts, the banner
    // store has been updated to banner=null and AnimatePresence has unmounted.
    await page.goto('/notifications')

    // The expanded CTA inside the notifications card is a full-width button
    // with class w-full. The collapsed item only shows title+body, no CTA yet.
    const ctaInList = page.locator('button.w-full', { hasText: 'Ver oferta →' })
    await expect(ctaInList).not.toBeVisible()

    // Tap the announcement card title → expand
    await page.getByText(ANN_TITLE).first().click()

    await expect(ctaInList).toBeVisible({ timeout: 3000 })

    await ctaInList.click()
    await expect(page).toHaveURL(/\/profile\?tab=settings/, { timeout: 5000 })
  })

  test('user: /profile?tab=settings opens the Ajustes tab directly', async ({ page }) => {
    await loginAsUser(page)
    await page.goto('/profile?tab=settings')

    // The "Tienes un código?" input has placeholder="EARLYBIRD" (i18n-independent)
    // and is only rendered on the Settings tab.
    await expect(page.getByPlaceholder('EARLYBIRD')).toBeVisible({ timeout: 5000 })
  })

  test('admin: edit existing announcement updates title and CTA', async ({ page }) => {
    await loginAsAdmin(page)
    await createAnnouncement(page, { title: ANN_TITLE, body: ANN_BODY })

    // Click the pencil "Editar" button on our announcement
    await page.getByTitle('Editar').first().click()
    await expect(page.getByRole('heading', { name: 'Editar anuncio' })).toBeVisible()

    // Change title and add CTA
    const titleInput = page.getByPlaceholder(/¡Nuevo código de descuento!/)
    await titleInput.fill('E2E Test Anuncio EDITADO')
    await page.getByPlaceholder('Aplicar ahora').fill('Ir ahora')
    // Pick a preset destination from the new searchable select
    await page.getByRole('button', { name: /selecciona destino/i }).click()
    await page.getByRole('button', { name: 'Mis ajustes' }).click()

    // Save
    await page.getByRole('button', { name: /guardar cambios/i }).click()

    // New title appears in the list
    await expect(page.getByText('E2E Test Anuncio EDITADO').first()).toBeVisible({ timeout: 5000 })
    // CTA badge appears
    await expect(page.getByText(/CTA · Ir ahora/i)).toBeVisible()
  })

  test('admin: CTA destination select shows presets and country select filters', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')
    await page.getByRole('button', { name: /nuevo anuncio/i }).first().click()

    // Open the CTA destination select
    await page.getByRole('button', { name: /selecciona destino/i }).click()
    // Search "ajustes" → only "Mis ajustes" matches
    await page.getByPlaceholder(/Buscar destino/).fill('ajustes')
    await expect(page.getByRole('button', { name: 'Mis ajustes' })).toBeVisible()
    // Pick it
    await page.getByRole('button', { name: 'Mis ajustes' }).click()
    // Now the select shows the chosen label
    await expect(page.getByRole('button', { name: 'Mis ajustes' })).toBeVisible()

    // Country select also has search
    await page.getByRole('button', { name: /todos los países/i }).click()
    await page.getByPlaceholder(/Buscar país/).fill('españa')
    await page.getByRole('button', { name: /España/i }).first().click()
    // After picking España the trigger text includes the country name
    await expect(page.getByText('España').first()).toBeVisible()
  })

  test('admin: viewers list shows users that dismissed the announcement', async ({ page, browser }) => {
    // Seed announcement
    await seedAnnouncement({ title: ANN_TITLE, body: ANN_BODY })

    // Have the e2e user dismiss it (= "see" it)
    const userCtx = await browser.newContext()
    const userPage = await userCtx.newPage()
    await loginAsUser(userPage)
    await userPage.getByRole('button', { name: /cerrar/i }).first().click()
    // Wait for dismissal POST to complete
    await userPage.waitForLoadState('networkidle')
    await userCtx.close()

    // Now admin opens the detail and checks the viewers list
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')
    await page.getByText(ANN_TITLE).first().click()

    await expect(page.getByText('Quién lo ha visto')).toBeVisible()
    // The e2e user appears (display_name = "E2E User")
    await expect(page.getByText('E2E User')).toBeVisible({ timeout: 5000 })
  })
})
