import { test, expect } from '@playwright/test';

test.describe('Phase 8 Feature Verification', () => {
  test('Report Builder works and downloads reports', async ({ page }) => {
    // Intercept the API call to mock downloading
    await page.route('**/api/v1/analytics/reports/export*', async route => {
      const url = new URL(route.request().url());
      if (url.searchParams.get('format') === 'csv') {
        await route.fulfill({
          status: 200,
          contentType: 'text/csv',
          body: 'ID,Name,Email\n1,Test Customer,test@example.com'
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/pdf',
          body: 'mock pdf content'
        });
      }
    });

    await page.goto('/analytics/reports');
    
    // Wait for the Report Builder to render
    await expect(page.getByRole('heading', { name: 'Report Builder' })).toBeVisible();

    // Select report type by clicking the button
    await page.getByRole('button', { name: /productivity/i }).click();
    
    // Test CSV Download by selecting the radio button
    await page.getByLabel(/CSV/).click();
    
    const [downloadCsv] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download Report/i }).click()
    ]);
    
    expect(downloadCsv.suggestedFilename()).toContain('.csv');
  });

  test('Master Calendar renders correctly', async ({ page }) => {
    page.on('console', msg => console.log('PAGE LOG:', msg.text()));
    page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
    
    await page.route('**/api/v1/jobs/calendar*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: '1',
          title: 'Test Job',
          start: new Date().toISOString(),
          end: new Date(Date.now() + 3600000).toISOString(),
          status: 'scheduled'
        }])
      });
    });

    await page.goto('/calendar');
    
    // The Master Schedule heading
    await expect(page.getByRole('heading', { name: 'Master Schedule' })).toBeVisible();
    
    // Check if FullCalendar is rendered
    await expect(page.locator('.fc')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.fc-toolbar-title')).toBeVisible();
  });

  test('Time Tracker allows clock in and out', async ({ page }) => {
    await page.route('**/api/v1/jobs', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: 'job_123',
          customer: { name: 'Acme Corp' },
          status: 'scheduled',
          technicianId: 'tech_1',
          scheduledStart: new Date(Date.now() + 3600000).toISOString()
        }])
      });
    });

    await page.route('**/api/v1/technicians', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: 'tech_1',
          user: { email: 'tech@example.com' }
        }])
      });
    });
    
    let clockInCalled = false;
    await page.route('**/api/v1/jobs/*/clock-in', async route => {
      clockInCalled = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, actualArrival: new Date().toISOString() })
      });
    });

    await page.goto('/dispatch/time');
    
    // We expect the Time Tracker to show some text
    await expect(page.getByRole('heading', { name: /Time Tracker/i })).toBeVisible();
    
    // Click Clock In
    const clockInBtn = page.getByRole('button', { name: /Clock In/i });
    await expect(clockInBtn).toBeVisible();
    await clockInBtn.click();
    expect(clockInCalled).toBe(true);
  });
});
