import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const ARTIFACT_DIR = path.resolve(process.cwd(), 'e2e-artifacts');

test.describe('DraftArena E2E + Visual QA', () => {
  test.beforeAll(async () => {
    await fs.mkdir(ARTIFACT_DIR, { recursive: true });
  });

  test('Auth registration, Personal Dashboard, and vs Smart Bot draft with recommendation portraits', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. Register a new captain account via /login
    await page.goto('/login');
    await page.getByRole('button', { name: /Create Account/i }).click();
    const uniqueSuffix = Date.now().toString().slice(-5);
    await page.getByPlaceholder('e.g. KairiID').fill(`Captain${uniqueSuffix}`);
    await page
      .getByPlaceholder('captain@squad.gg')
      .fill(`captain${uniqueSuffix}@mlbb.gg`);
    await page.getByPlaceholder('••••••••').fill('secret123');
    await page
      .getByRole('button', { name: /Register & Open Dashboard/i })
      .click();

    await page.waitForURL(/\/dashboard/);
    await expect(
      page.getByRole('heading', { name: new RegExp(`Captain${uniqueSuffix}`, 'i') }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'dashboard.png'),
      fullPage: true,
    });

    // 2. Navigate to Lobby & launch vs Smart Bot room
    await page.getByRole('link', { name: /New Draft Room/i }).click();
    await page.waitForURL('/');
    await expect(page.getByText('Engine Live (memory)')).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole('button', { name: /Ranked 6-Ban/i }).click();
    await page.getByRole('button', { name: /Launch Draft Room/i }).click();

    await page.waitForURL(/\/room\/[A-Z0-9]+/);
    await expect(page.getByText(/AI BOT/i)).toBeVisible();

    // Start draft
    await page.getByRole('button', { name: /Start Draft/i }).click();
    await expect(page.getByRole('button', { name: /Lock In Ban/i })).toBeVisible();

    // Verify priority recommendation portraits loaded (naturalWidth > 0)
    await expect(async () => {
      const loadedRecImages = await page.evaluate(() => {
        const imgs = Array.from(
          document.querySelectorAll('img[fetchpriority="high"]'),
        ).slice(0, 4);
        return imgs.filter(
          (img) =>
            (img as HTMLImageElement).complete &&
            (img as HTMLImageElement).naturalWidth > 0,
        ).length;
      });
      expect(loadedRecImages).toBeGreaterThanOrEqual(3);
    }).toPass({ timeout: 10_000 });

    // Lock Blue Ban 1 -> Bot auto-locks Red Ban 1
    await page.getByRole('button', { name: 'Fanny' }).first().click();
    await page.getByRole('button', { name: /Lock In Ban/i }).click();

    await expect(page.getByText('#1')).toBeVisible({ timeout: 5000 });
    await expect(page.getByText('#2')).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/Draft Verdict/i)).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'room.png'),
      fullPage: true,
    });

    // 3. Verify saved draft appears in /dashboard and open Verdict -> AI Coach & Replay
    await page.getByRole('link', { name: /Dashboard/i }).first().click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByText('1 saved rooms')).toBeVisible();

    await page.getByRole('link', { name: /Verdict/i }).first().click();
    await page.waitForURL(/\/draft\/[A-Z0-9]+/);
    await expect(page.getByText(/Draft Replay/i)).toBeVisible();
    await page
      .getByRole('button', { name: /Generate AI Coach Playbook/i })
      .click();
    await expect(page.getByText(/Early Game \(0–5m\)/i)).toBeVisible({
      timeout: 8000,
    });
    await expect(page.getByText('MVP Watch:')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Heroes Tier List renders 133 heroes, portraits load, and filters work', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/heroes');
    await expect(page.getByText(/Live Meta Roster \(133 Heroes\)/i)).toBeVisible();

    await page.waitForTimeout(1500);
    const loadedImages = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img')).slice(0, 15);
      return imgs.filter((img) => img.complete && img.naturalWidth > 0).length;
    });
    expect(loadedImages).toBeGreaterThanOrEqual(8);

    await page.getByRole('button', { name: 'S+', exact: true }).click();
    await expect(page.getByText('Win Rate').first()).toBeVisible();
    await expect(page.getByText('Ban Rate').first()).toBeVisible();
    await page.waitForTimeout(800);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'heroes.png'),
      fullPage: true,
    });

    expect(errors).toEqual([]);
  });
});
