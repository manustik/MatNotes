import { Page, expect } from '@playwright/test'
import { getCredentials } from './factory'

async function fillLoginForm(page: Page, email: string, password: string) {
  await page.goto('/auth/login')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('form button[type="submit"]').click()
}

/**
 * Logs the page in with the e2e admin credentials. Returns once the URL
 * has settled on /admin (the auth redirect for admin users).
 */
export async function loginAsAdmin(page: Page) {
  const { admin } = await getCredentials()
  await fillLoginForm(page, admin.email, admin.password)
  await page.waitForURL(/\/admin($|\/)/, { timeout: 15_000 })
  await expect(page).toHaveURL(/\/admin/)
}

/**
 * Logs the page in with the e2e regular user. Returns once URL is /home.
 */
export async function loginAsUser(page: Page) {
  const { user } = await getCredentials()
  await fillLoginForm(page, user.email, user.password)
  await page.waitForURL(/\/home/, { timeout: 15_000 })
}
