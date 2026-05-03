import { test, expect } from '@playwright/test'
import { loginAsUser } from '../helpers/auth'
import { resetFactory, seedAnnouncement, setUserProfile } from '../helpers/factory'

const TITLE_ALL  = 'E2E Para todos'
const TITLE_PRO  = 'E2E Solo Pro'
const TITLE_FREE = 'E2E Solo Free'
const TITLE_ES   = 'E2E Solo España'
const TITLE_US   = 'E2E Solo USA'

test.describe('Announcements — targeting', () => {
  test.beforeEach(async () => {
    await resetFactory()
    await setUserProfile({ country: null }) // start neutral
  })
  test.afterAll(async () => {
    await resetFactory()
    await setUserProfile({ country: null })
  })

  test('audiencia "Todos" → free user lo ve', async ({ page }) => {
    await seedAnnouncement({ title: TITLE_ALL, body: 'Para todos', target_tier: 'all' })
    await loginAsUser(page)
    await expect(page.getByText(TITLE_ALL).first()).toBeVisible({ timeout: 10_000 })
  })

  test('audiencia "Pro" → free user NO lo ve', async ({ page }) => {
    await seedAnnouncement({ title: TITLE_PRO, body: 'Solo para Pro', target_tier: 'pro' })
    await loginAsUser(page)
    // Wait long enough for the banner to NOT appear
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(TITLE_PRO)).not.toBeVisible()
  })

  test('audiencia "Free" → free user SÍ lo ve', async ({ page }) => {
    await seedAnnouncement({ title: TITLE_FREE, body: 'Solo para Free', target_tier: 'free' })
    await loginAsUser(page)
    await expect(page.getByText(TITLE_FREE).first()).toBeVisible({ timeout: 10_000 })
  })

  test('país coincidente → user con country=ES lo ve', async ({ page }) => {
    await setUserProfile({ country: 'ES' })
    await seedAnnouncement({ title: TITLE_ES, body: 'Solo España', target_tier: 'all', target_country: 'ES' })
    await loginAsUser(page)
    await expect(page.getByText(TITLE_ES).first()).toBeVisible({ timeout: 10_000 })
  })

  test('país NO coincidente → user con country=ES no lo ve', async ({ page }) => {
    await setUserProfile({ country: 'ES' })
    await seedAnnouncement({ title: TITLE_US, body: 'Solo USA', target_tier: 'all', target_country: 'US' })
    await loginAsUser(page)
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(TITLE_US)).not.toBeVisible()
  })
})
