import { test, expect } from '@playwright/test'
import { loginAsAdmin } from '../helpers/auth'
import { resetFactory } from '../helpers/factory'

test.describe('Admin panel — regression smoke', () => {
  test.beforeEach(async () => { await resetFactory() })

  test('admin lands on /admin and sees Resumen heading', async ({ page }) => {
    await loginAsAdmin(page)
    await expect(page).toHaveURL(/\/admin($|\?)/)
    await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible()
    // KPI cards visible
    await expect(page.getByText(/Usuarios totales/i)).toBeVisible()
    await expect(page.getByText(/MAU \(30d\)|Activos \(30d\)/i)).toBeVisible()
  })

  test('/admin/users carga con tabla y filtros', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/users')
    await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible()
    await expect(page.getByPlaceholder(/buscar/i)).toBeVisible()
    // At least header columns
    await expect(page.getByText('Email')).toBeVisible()
    await expect(page.getByText('Cinturón')).toBeVisible()
  })

  test('/admin/codes carga vacío o con códigos', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/codes')
    await expect(page.getByRole('heading', { name: /códigos/i })).toBeVisible()
    // Either empty state or table — both contain "Nuevo código"
    await expect(page.getByRole('button', { name: /nuevo código/i }).first()).toBeVisible()
  })

  test('/admin/referrals carga con configuración + KPIs', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/referrals')
    await expect(page.getByRole('heading', { name: 'Referidos', exact: true })).toBeVisible()
    await expect(page.getByText(/Configuración/i)).toBeVisible()
    await expect(page.getByText(/Total referidos/i)).toBeVisible()
  })

  test('/admin/ai carga con dashboard de uso', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/ai')
    await expect(page.getByRole('heading', { name: /Uso de IA/i })).toBeVisible()
    await expect(page.getByText(/Coste total/i)).toBeVisible()
  })

  test('/admin/announcements carga con botón Nuevo anuncio', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/admin/announcements')
    await expect(page.getByRole('heading', { name: 'Anuncios' })).toBeVisible()
    await expect(page.getByRole('button', { name: /nuevo anuncio/i }).first()).toBeVisible()
  })
})
