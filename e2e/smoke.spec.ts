import { expect, test } from '@playwright/test';

// The app autosaves to localStorage (zustand persist); start every test clean
// so state never bleeds between tests or runs.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
});

test('app loads with the drawing toolbar', async ({ page }) => {
  await expect(page).toHaveTitle('Underfloor Heating Designer');
  for (const label of ['Select', 'Manifold', 'Polygon zone', 'Rect zone', 'Route Leaders', 'Measure']) {
    await expect(page.getByRole('button', { name: label })).toBeVisible();
  }
});

test('place manifold, draw a rect zone, and get a spiral with a real length', async ({ page }) => {
  const canvas = page.locator('.konvajs-content');
  await expect(canvas).toBeVisible();

  // Place the manifold below where the room will go.
  await page.getByRole('button', { name: 'Manifold' }).click();
  await canvas.click({ position: { x: 500, y: 620 } });
  await expect(page.getByText('Manifold placed')).toBeVisible();

  // Draw a rectangle zone: two corner clicks. At the default scale of
  // 10 mm per screen pixel this is a 4.4 m x 3.0 m room.
  await page.getByRole('button', { name: 'Rect zone' }).click();
  await canvas.click({ position: { x: 200, y: 150 } });
  await canvas.click({ position: { x: 640, y: 450 } });

  // The Zones tab of the side panel shows the zone with a generated spiral length.
  await page.locator('.side-panel-tab', { hasText: 'Zones' }).click();
  const lengths = page.locator('.zone-lengths').first();
  await expect(lengths).toBeVisible();
  await expect(lengths).toContainText('Total:');

  const text = (await lengths.textContent()) ?? '';
  const spiralMeters = Number(/spiral\s+([\d.]+)m/.exec(text)?.[1]);
  // A 13 m² room must hold tens of meters of pipe — anything tiny means the
  // generator silently failed.
  expect(spiralMeters).toBeGreaterThan(10);
});

test('polygon zone drawn with sloppy clicks still gets a spiral', async ({ page }) => {
  const canvas = page.locator('.konvajs-content');
  await page.getByRole('button', { name: 'Polygon zone' }).click();

  // Corners deliberately off by up to ~9 px (≈90 mm) — the way a human
  // actually clicks. Draw-time snapping must straighten every edge.
  await canvas.click({ position: { x: 203, y: 148 } });
  await canvas.click({ position: { x: 648, y: 157 } });
  await canvas.click({ position: { x: 641, y: 452 } });
  await canvas.click({ position: { x: 196, y: 443 } });
  // Close by clicking back on the first vertex.
  await canvas.click({ position: { x: 205, y: 151 } });

  await page.locator('.side-panel-tab', { hasText: 'Zones' }).click();
  const lengths = page.locator('.zone-lengths').first();
  await expect(lengths).toBeVisible();
  const text = (await lengths.textContent()) ?? '';
  const spiralMeters = Number(/spiral\s+([\d.]+)m/.exec(text)?.[1]);
  expect(spiralMeters).toBeGreaterThan(10);
});

test('over-budget room splits into circuits that each fit', async ({ page }) => {
  const canvas = page.locator('.konvajs-content');
  // 9 × 5 m at 10 mm/px and 150 mm spacing ≈ 300 m of pipe — way over 100 m.
  await page.getByRole('button', { name: 'Rect zone' }).click();
  await canvas.click({ position: { x: 120, y: 150 } });
  await canvas.click({ position: { x: 1020, y: 650 } });

  await page.locator('.side-panel-tab', { hasText: 'Zones' }).click();
  await expect(page.locator('.zone-lengths.over-limit')).toHaveCount(1);

  await page.getByRole('button', { name: 'Split into circuits' }).click();

  // Multiple circuits now, and not a single one over budget.
  await expect(page.locator('.zone-lengths.over-limit')).toHaveCount(0);
  expect(await page.locator('.zone-lengths').count()).toBeGreaterThanOrEqual(3);

  for (const text of await page.locator('.zone-lengths').allTextContents()) {
    const total = Number(/Total:([\d.]+)m/.exec(text.replace(/\s/g, ''))?.[1]);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(100);
  }
});

test('shopping list shows per-circuit cuts and totals', async ({ page }) => {
  const canvas = page.locator('.konvajs-content');
  await page.getByRole('button', { name: 'Rect zone' }).click();
  await canvas.click({ position: { x: 200, y: 150 } });
  await canvas.click({ position: { x: 640, y: 450 } });

  await page.locator('.side-panel-tab', { hasText: 'List' }).click();

  // One circuit: 4.4 × 3.0 m at 150 mm ≈ 80-90 m spiral → cut length with margin.
  const cut = page.locator('.shopping-cut');
  await expect(cut).toHaveCount(1);
  await expect(cut.first()).toContainText(/cut \d+ m/);
  await expect(page.locator('.grand-total')).toContainText(/Total pipe: \d+ m in 1 cuts/);
  await expect(page.locator('.grand-total')).toContainText('1 port pairs');

  // Raising the safety margin raises the cut length.
  const before = Number(/cut (\d+) m/.exec((await cut.first().textContent()) ?? '')?.[1]);
  await page.locator('.setting-row input[type="number"]').fill('20');
  const after = Number(/cut (\d+) m/.exec((await cut.first().textContent()) ?? '')?.[1]);
  expect(after).toBeGreaterThan(before);
});

test('undo removes a drawn zone, redo restores it', async ({ page }) => {
  const canvas = page.locator('.konvajs-content');
  await page.getByRole('button', { name: 'Rect zone' }).click();
  await canvas.click({ position: { x: 200, y: 150 } });
  await canvas.click({ position: { x: 640, y: 450 } });

  await page.locator('.side-panel-tab', { hasText: 'Zones' }).click();
  await expect(page.locator('.zone-lengths')).toHaveCount(1);

  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('.zone-lengths')).toHaveCount(0);

  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(page.locator('.zone-lengths')).toHaveCount(1);
});
