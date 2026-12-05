import { expect, test } from '@playwright/test';

test.describe('Atmos Weather Platform E2E', () => {
  test('Guest flow: loads dashboard, switches units, toggles 16-day forecast and theme', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Next 24 Hours' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '24-Hour Trends' })).toBeVisible();

    // Switch forecast range to 16 days
    await page.getByRole('button', { name: '16 Days' }).click();
    await expect(page.getByRole('heading', { name: '16-Day Forecast' })).toBeVisible();

    // Switch chart tab to Precipitation
    await page.getByRole('tab', { name: 'Precipitation' }).click();
    await expect(page.getByRole('tab', { name: 'Precipitation' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Toggle Imperial units
    await page.getByRole('button', { name: '°F' }).click();
    await expect(page.getByRole('button', { name: '°F' })).toHaveAttribute('aria-pressed', 'true');

    // Toggle Dark theme
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('Authenticated flow: register, save favorite, reload, and verify persistence', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-${Date.now()}@atmos.example`;
    await page.goto('/');

    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Create account' }).first().click();

    await page.getByLabel('Full name').fill('E2E Tester');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel(/Password/).fill('correct horse battery staple');
    await page.locator('[role="dialog"] form button[type="submit"]').click();

    await expect(page.getByText('E2E Tester')).toBeVisible({ timeout: 15000 });

    // Save current location as favorite
    await page.getByRole('button', { name: /Save .* to favorites/i }).click();
    await expect(page.getByText('Favorites')).toBeVisible({ timeout: 10000 });

    // Reload browser to verify silent HttpOnly refresh + persisted favorite
    await page.reload();
    await expect(page.getByText('E2E Tester')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Favorites')).toBeVisible();

    // Sign out
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });
});
