import { Page, expect } from '@playwright/test'

export interface CreateAnnouncementOpts {
  title: string
  body: string
  emoji?: string
  color?: 'info' | 'success' | 'warning' | 'danger'
  ctaLabel?: string
  ctaUrl?: string
  audience?: 'Todos los usuarios' | 'Solo Free (sin trial)' | 'Solo en trial activo' | 'Solo Pro'
  country?: string
  expiresAt?: string // datetime-local format: YYYY-MM-DDTHH:mm
}

/**
 * Opens the create-announcement modal and fills it with the given data.
 * Assumes the page is already at /admin/announcements.
 */
export async function createAnnouncement(page: Page, opts: CreateAnnouncementOpts) {
  await page.goto('/admin/announcements')
  await page.getByRole('button', { name: /nuevo anuncio/i }).first().click()
  await expect(page.getByRole('heading', { name: /nuevo anuncio/i })).toBeVisible()

  await page.getByPlaceholder(/¡Nuevo código de descuento!/).fill(opts.title)
  await page.getByPlaceholder(/Usa BIENVENIDO/).fill(opts.body)

  if (opts.emoji) {
    await page.getByPlaceholder('🎉').fill(opts.emoji)
  }

  if (opts.color) {
    // Color picker has 4 buttons: info, success, warning, danger (in order)
    const idx = ['info', 'success', 'warning', 'danger'].indexOf(opts.color)
    const colorBtns = page.locator('div:has(> label:has-text("Color")) button')
    await colorBtns.nth(idx).click()
  }

  if (opts.ctaLabel) {
    await page.getByPlaceholder('Aplicar ahora').fill(opts.ctaLabel)
  }
  if (opts.ctaUrl) {
    // The CTA destination is now a SearchableSelect. Open it, switch to
    // "URL personalizada" mode and type the value.
    await page.getByRole('button', { name: 'Selecciona destino' }).click()
    await page.getByRole('button', { name: /URL personalizada/i }).click()
    await page.getByPlaceholder(/https:\/\/… o \/ruta-personalizada/).fill(opts.ctaUrl)
  }
  if (opts.audience) {
    await page.locator('select').filter({ hasText: 'Todos los usuarios' }).selectOption({ label: opts.audience })
  }
  if (opts.country) {
    await page.getByPlaceholder('ES').fill(opts.country)
  }
  if (opts.expiresAt) {
    await page.locator('input[type="datetime-local"]').fill(opts.expiresAt)
  }

  await page.getByRole('button', { name: /publicar/i }).click()

  // Wait for the card to appear (modal closes + list refreshes)
  await expect(page.getByText(opts.title).first()).toBeVisible({ timeout: 5000 })
}

/**
 * Click the trash button for the announcement with the given title and confirm.
 * Robust to other announcements being present in the list.
 */
export async function deleteAnnouncement(page: Page, title: string) {
  await page.goto('/admin/announcements')
  // Innermost card that contains the title (avoid grabbing the page wrapper)
  const card = page.locator('div', { hasText: title }).filter({ has: page.getByTitle('Eliminar') }).first()
  await expect(card).toBeVisible()

  page.once('dialog', (d) => d.accept())
  await card.getByTitle('Eliminar').first().click()

  // Card with this title disappears
  await expect(page.getByText(title)).not.toBeVisible({ timeout: 5000 })
}

/**
 * Toggle is_active on an announcement (clicks Power/PowerOff icon).
 */
export async function toggleAnnouncement(page: Page, title: string) {
  await page.goto('/admin/announcements')
  const card = page.locator('div', { hasText: title }).first()
  await expect(card).toBeVisible()
  const toggleBtn = card.locator('button[title="Activar"], button[title="Desactivar"]').first()
  await toggleBtn.click()
}
