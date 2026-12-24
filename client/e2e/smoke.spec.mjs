import { test, expect } from '@playwright/test';

test('landing page renders successfully', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('body')).not.toBeEmpty();
});

test('swipe route renders its unauthenticated state', async ({ page }) => {
  await page.goto('/swipe');
  await expect(page.getByText('You need to sign in')).toBeVisible();
  await expect(page.getByRole('link', { name: /sign in with github/i })).toBeVisible();
});

test('leaderboard route renders its unauthenticated state', async ({ page }) => {
  await page.goto('/leaderboard');
  await expect(page.getByText('You need to sign in')).toBeVisible();
});
