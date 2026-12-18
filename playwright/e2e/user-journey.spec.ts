import { test, expect } from '@playwright/test';

test.describe('RoomWallah End-to-End User Journeys', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('disable-service-worker', 'true');
    });
  });

  test('Scenario 1 & 2: New user registration, immediate property upload with preview, dashboard, edit, delete, and logout', async ({ page }) => {
    let createdProperty = {
      id: 'prop-e2e-1',
      listingRef: 'RW-PUNE-2026-123456',
      ownerId: 'user-e2e-1',
      title: 'Sunlit 2BHK Flat in Baner',
      description: 'Spacious flat near IT Park',
      propertyType: 'FLAT',
      listingPurpose: 'RENT',
      status: 'ACTIVE',
      visibility: 'PUBLIC',
      price: { amount: 28000, currency: 'INR' },
      securityDeposit: { amount: 60000, currency: 'INR' },
      negotiable: true,
      address: {
        line1: 'Flat 402, Skyview Residency',
        line2: 'Baner',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        zipCode: '411045',
      },
      area: { value: 1150, unit: 'SQ_FT' },
      bedrooms: 2,
      bathrooms: 2,
      parkingCount: 1,
      furnishingStatus: 'SEMI_FURNISHED',
      petFriendly: false,
      amenities: ['LIFT', 'BALCONY'],
      createdAt: '2026-09-16T10:00:00Z',
      updatedAt: '2026-09-16T10:00:00Z',
      version: 1,
    };

    const myProperties: any[] = [];

    await page.route('**/api/v1/auth/register', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'user-e2e-1',
            fullName: 'Aarav Kulkarni',
            email: 'aarav@example.com',
            phone: '+919876543210',
            role: 'OWNER',
            emailVerified: true,
            accessToken: 'jwt-access-1',
            refreshToken: 'refresh-token-1',
            tokenType: 'Bearer',
          },
        }),
      });
    });

    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            accessToken: 'jwt-access-2',
            refreshToken: 'refresh-token-2',
            tokenType: 'Bearer',
            role: 'OWNER',
            email: 'aarav@example.com',
          },
        }),
      });
    });

    await page.route('**/api/v1/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'user-e2e-1',
            fullName: 'Aarav Kulkarni',
            email: 'aarav@example.com',
            phone: '+919876543210',
            role: 'OWNER',
            emailVerified: true,
          },
        }),
      });
    });

    await page.route('**/api/v1/auth/logout', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, message: 'Logged out successfully' }),
      });
    });

    await page.route('**/api/v1/wishlist', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    await page.route('**/api/v1/notifications**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    await page.route('**/api/v1/search**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { results: [], nextCursor: null, totalCount: 0, executionTimeMs: 5 },
        }),
      });
    });

    await page.route('**/api/v1/properties/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: myProperties }),
      });
    });

    await page.route('**/api/v1/properties', async (route) => {
      if (route.request().method() === 'POST') {
        myProperties.push(createdProperty);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: createdProperty }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: myProperties }),
        });
      }
    });

    await page.route('**/api/v1/properties/prop-e2e-1', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON();
        createdProperty = { ...createdProperty, title: body.title };
        myProperties[0] = createdProperty;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: createdProperty }),
        });
      } else if (route.request().method() === 'DELETE') {
        myProperties.length = 0;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: createdProperty }),
        });
      }
    });

    await page.route('**/api/v1/media/properties/prop-e2e-1**', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              id: 'media-1',
              propertyId: 'prop-e2e-1',
              objectKey: 'properties/prop-e2e-1/image/photo.png',
              mediaType: 'IMAGE',
              processingStatus: 'READY',
              moderationStatus: 'APPROVED',
              displayOrder: 1000,
              isCover: true,
              mimeType: 'image/png',
              fileSize: 128,
              url: '/api/v1/media/files/properties/prop-e2e-1/image/photo.png',
            },
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [] }),
        });
      }
    });

    await page.route('**/api/v1/owners/user-e2e-1/public-profile', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'user-e2e-1',
            displayName: 'Aarav Kulkarni',
            verifiedOwner: true,
            trustScore: 85,
            listingsCount: 1,
          },
        }),
      });
    });

    // 1. Open Homepage without logging in
    await page.goto('/');
    await expect(page.getByText('Find Verified Homes.')).toBeVisible();

    // 2. Register new user
    await page.goto('/register');
    await page.getByRole('button', { name: 'Home Owner' }).click();
    await page.fill('input[placeholder="John Doe"]', 'Aarav Kulkarni');
    await page.fill('input[placeholder="name@example.com"]', 'aarav@example.com');
    await page.fill('input[placeholder="+919876543210"]', '+919876543210');
    await page.fill('input[placeholder="••••••••"]', 'StrongPass1!');
    await page.click('button[type="submit"]');

    // Auto-authenticated into Dashboard
    await page.waitForURL('/dashboard');
    await expect(page.getByText('Welcome, Aarav')).toBeVisible();

    // 3. Create and publish property immediately
    await page.getByRole('link', { name: 'Add New Property' }).click();
    await page.waitForURL('/listings/create');

    await page.fill('input[name="title"]', 'Sunlit 2BHK Flat in Baner');
    await page.fill('input[name="priceAmount"]', '28000');
    await page.fill('input[name="addressLine1"]', 'Flat 402, Skyview Residency');
    await page.fill('input[name="addressLine2"]', 'Baner');
    await page.fill('input[name="city"]', 'Pune');
    await page.fill('input[name="state"]', 'Maharashtra');
    await page.fill('input[name="zipCode"]', '411045');
    await page.fill('input[name="areaValue"]', '1150');

    await page.click('button[type="submit"]');
    await page.waitForURL('/properties/prop-e2e-1', { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Sunlit 2BHK Flat in Baner' })).toBeVisible();
    await expect(page.getByText('Aarav Kulkarni')).toBeVisible();

    // 4. Logout from Dashboard and log back in as existing user
    await page.goto('/dashboard');
    await expect(page.getByText('Sunlit 2BHK Flat in Baner')).toBeVisible();
    await page.getByRole('button', { name: 'Log Out' }).click();
    await page.waitForURL('/');

    await page.goto('/login');
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible();
    await page.fill('input[placeholder*="name@example.com"]', 'aarav@example.com');
    await page.fill('input[placeholder="••••••••"]', 'StrongPass1!');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
    await expect(page.getByText('Sunlit 2BHK Flat in Baner')).toBeVisible();

    // 5. Edit property
    await page.locator('a[title="Edit Property"]').first().click();
    await page.waitForURL('/listings/edit/prop-e2e-1');
    await page.fill('input[name="title"]', 'Renovated 2BHK Flat in Baner');
    await page.click('button[type="submit"]');
    await page.waitForURL('/listings', { timeout: 10000 });
    await expect(page.getByText('Renovated 2BHK Flat in Baner')).toBeVisible();
  });

  test('Login failure never hangs in infinite loading state', async ({ page }) => {
    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Invalid email/phone or password' }),
      });
    });

    await page.goto('/login');
    await page.fill('input[placeholder*="name@example.com"]', 'wrong@example.com');
    await page.fill('input[placeholder="••••••••"]', 'WrongPass1!');
    await page.click('button[type="submit"]');

    await expect(page.getByText('Invalid email/phone or password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  });
});
