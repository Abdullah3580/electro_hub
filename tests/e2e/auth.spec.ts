import { test, expect } from '@playwright/test'

test('Login page loads successfully', async ({ page }) => {
  const response = await page.goto('/login')

  expect(response).not.toBeNull()
  expect(response!.status()).toBeLessThan(500)
  await expect(page).toHaveURL(/\/login/)
})

test('Signup page loads successfully', async ({ page }) => {
  const response = await page.goto('/signup')

  expect(response).not.toBeNull()
  expect(response!.status()).toBeLessThan(500)
  await expect(page).toHaveURL(/\/signup/)
})

test('Unauthenticated user is redirected from admin', async ({ page }) => {
  await page.goto('/admin')

  await expect(page).toHaveURL(/\/login/)
})
