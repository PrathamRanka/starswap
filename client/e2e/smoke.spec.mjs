import { test, expect } from '@playwright/test';

const signedInUser = {
  id: 'user-1',
  username: 'test-developer',
  avatarUrl: '',
  leaderboardScore: 42,
  streakCount: 3
};

const repository = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Awesome Project',
  fullName: 'sample/awesome-project',
  pitch: 'A useful open-source project for developers.',
  githubStars: 1250,
  language: 'TypeScript',
  languages: ['TypeScript'],
  url: 'https://github.com/sample/awesome-project',
  owner: { username: 'sample', avatarUrl: '' }
};

async function mockSignedInSession(page) {
  await page.route('**/api/user/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data: signedInUser })
  }));
}

test('landing page renders successfully', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('body')).not.toBeEmpty();
});

test('unauthenticated users are prompted to sign in on swipe and leaderboard', async ({ page }) => {
  await page.goto('/swipe');
  await expect(page.getByText('You need to sign in')).toBeVisible();
  await expect(page.getByRole('link', { name: /sign in with github/i })).toBeVisible();

  await page.goto('/leaderboard');
  await expect(page.getByText('You need to sign in')).toBeVisible();
});

test('signed-in developers can browse and filter the repository feed', async ({ page }) => {
  await mockSignedInSession(page);
  const feedRequests = [];
  await page.route('**/api/repository/feed**', async (route) => {
    feedRequests.push(new URL(route.request().url()));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [repository], meta: { nextCursor: null } })
    });
  });

  await page.goto('/swipe');
  await expect(page.getByText('Awesome Project')).toBeVisible();
  await expect(page.getByText('Discover Open Source')).toBeVisible();

  await page.getByLabel('Language').fill('TypeScript');
  await expect.poll(() => feedRequests.some((url) => url.searchParams.get('language') === 'TypeScript')).toBe(true);
});

test('a STAR gesture posts one swipe and the leaderboard displays repository data', async ({ page }) => {
  await mockSignedInSession(page);
  await page.route('**/api/repository/feed**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data: [repository], meta: { nextCursor: null } })
  }));

  let swipePayload;
  await page.route('**/api/swipe', async (route) => {
    swipePayload = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { swipe: { id: 'swipe-1' }, newScore: 50 } })
    });
  });

  await page.goto('/swipe');
  await expect(page.getByText('Awesome Project')).toBeVisible();
  const card = page.locator('.cursor-grab').first();
  const bounds = await card.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) return;

  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 220, bounds.y + bounds.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => swipePayload?.type).toBe('STAR');
  expect(swipePayload.repoId).toBe(repository.id);

  await page.route('**/api/leaderboard/repos?limit=50', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      success: true,
      data: [{
        id: repository.id,
        name: repository.name,
        githubStars: repository.githubStars,
        pitch: repository.pitch,
        language: repository.language,
        url: repository.url,
        rank: 1,
        owner: repository.owner
      }]
    })
  }));
  await page.goto('/leaderboard');
  await expect(page.getByText('Awesome Project')).toBeVisible();
});
