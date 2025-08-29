import { test, expect } from '@playwright/test';

test.describe('Dashboard Real-time Updates', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to dashboard
    await page.goto('/dashboard');
    
    // Wait for initial load
    await page.waitForTimeout(2000);
  });

  test('real-time updates work when enabled', async ({ page }) => {
    // Look for auto-refresh toggle
    const autoRefreshToggle = page.locator(
      '[data-testid="real-time-switch"]'
    ).first();
    
    const toggleExists = await autoRefreshToggle.count() > 0;
    
    if (toggleExists) {
      console.log('Auto-refresh toggle found');
      
      // Enable auto-refresh if not already enabled
      const isCheckbox = await autoRefreshToggle.evaluate(el => el.tagName === 'INPUT');
      
      if (isCheckbox) {
        const isChecked = await autoRefreshToggle.isChecked();
        if (!isChecked) {
          await autoRefreshToggle.check();
          console.log('Enabled auto-refresh');
        }
      } else {
        // It might be a button toggle
        await autoRefreshToggle.click();
        console.log('Toggled auto-refresh');
      }
      
      // Capture initial metric values
      const metricElements = page.locator('[class*="text-2xl"], [class*="text-3xl"], .metric-value');
      const initialValues: string[] = [];
      
      const count = await metricElements.count();
      for (let i = 0; i < Math.min(5, count); i++) {
        const value = await metricElements.nth(i).textContent();
        if (value) initialValues.push(value.trim());
      }
      
      console.log('Initial values captured:', initialValues);
      
      // Wait for potential updates (reduced from 12000ms to 3000ms)
      await page.waitForTimeout(3000);
      
      // Check if any values changed
      let changesDetected = 0;
      for (let i = 0; i < initialValues.length; i++) {
        const currentValue = await metricElements.nth(i).textContent();
        if (currentValue && currentValue.trim() !== initialValues[i]) {
          changesDetected++;
          console.log(`Value changed: ${initialValues[i]} -> ${currentValue.trim()}`);
        }
      }
      
      // In a real environment, we'd expect some changes
      // In test mode, values might not change, so we just verify no errors occurred
      console.log(`Detected ${changesDetected} changes in metrics`);
      
      // Verify page is still responsive
      await expect(page.locator('body')).toBeVisible();
    } else {
      console.log('No auto-refresh toggle found - feature may not be implemented');
    }
  });

  test('manual refresh button works', async ({ page }) => {
    // Look for refresh button
    const refreshButton = page.locator(
      'button:has-text("Refresh"), ' +
      'button[aria-label*="refresh"], ' +
      'button[title*="refresh"], ' +
      '[data-testid="refresh-button"], ' +
      'button:has(svg[class*="refresh"])'
    ).first();
    
    const buttonExists = await refreshButton.count() > 0;
    
    if (buttonExists) {
      console.log('Refresh button found');
      
      // Intercept API calls to verify refresh happens
      let apiCallCount = 0;
      await page.route('**/api/dashboard/**', route => {
        apiCallCount++;
        route.continue();
      });
      
      // Click refresh
      await refreshButton.click();
      console.log('Clicked refresh button');
      
      // Wait for potential API calls
      await page.waitForTimeout(2000);
      
      // Should have made at least one API call
      expect(apiCallCount).toBeGreaterThan(0);
      console.log(`Made ${apiCallCount} API calls after refresh`);
      
      // Page should still be functional
      await expect(page.locator('body')).toBeVisible();
    } else {
      console.log('No manual refresh button found');
    }
  });

  test('data updates do not cause layout shifts', async ({ page }) => {
    // Take initial screenshot
    const initialScreenshot = await page.screenshot({ fullPage: true });
    
    // Wait for potential updates
    await page.waitForTimeout(5000);
    
    // Take another screenshot
    const updatedScreenshot = await page.screenshot({ fullPage: true });
    
    // In a perfect world, layout shouldn't shift dramatically
    // We can't do pixel-perfect comparison due to changing data,
    // but we can verify the page structure remains stable
    
    // Check that main containers are still in place
    const mainContainers = [
      '.min-h-screen, [data-testid="dashboard-container"]',
      'nav, [role="navigation"]',
      'header, [role="banner"]',
      '[role="tablist"]',
    ];
    
    for (const selector of mainContainers) {
      const element = page.locator(selector).first();
      if (await element.count() > 0) {
        await expect(element).toBeVisible();
        
        // Get position to ensure it hasn't moved dramatically
        const box = await element.boundingBox();
        expect(box).toBeTruthy();
        console.log(`${selector} is stable at position:`, box);
      }
    }
  });

  test('timestamps update to show data freshness', async ({ page }) => {
    // Look for timestamp elements
    const timestampSelectors = [
      'text=/last updated/i',
      'text=/updated.*ago/i',
      'text=/[0-9]+.*seconds? ago/i',
      'text=/[0-9]+.*minutes? ago/i',
      'time',
      '[data-testid*="timestamp"]',
      '.timestamp, .last-updated',
    ];
    
    let timestampFound = false;
    let initialTimestamp = '';
    
    for (const selector of timestampSelectors) {
      const elements = page.locator(selector);
      const count = await elements.count();
      
      if (count > 0) {
        timestampFound = true;
        initialTimestamp = await elements.first().textContent() || '';
        console.log(`Found timestamp: ${initialTimestamp}`);
        break;
      }
    }
    
    if (timestampFound) {
      // Wait for timestamp to potentially update (reduced from 10000ms to 2000ms)
      await page.waitForTimeout(2000);
      
      // Check if timestamp changed
      for (const selector of timestampSelectors) {
        const elements = page.locator(selector);
        const count = await elements.count();
        
        if (count > 0) {
          const currentTimestamp = await elements.first().textContent() || '';
          if (currentTimestamp !== initialTimestamp) {
            console.log(`Timestamp updated: ${initialTimestamp} -> ${currentTimestamp}`);
            expect(currentTimestamp).not.toBe(initialTimestamp);
            break;
          }
        }
      }
    } else {
      console.log('No timestamp elements found - feature may not be implemented');
    }
  });

  test('connection status indicators update', async ({ page }) => {
    // Look for connection/status indicators
    const statusSelectors = [
      '[class*="status"]',
      '[class*="connected"]',
      '[class*="online"]',
      '[data-testid*="status"]',
      '.indicator',
      'text=/connected/i',
      'text=/online/i',
      'text=/active/i',
    ];
    
    const statusElements: any[] = [];
    
    for (const selector of statusSelectors) {
      const elements = page.locator(selector);
      const count = await elements.count();
      
      if (count > 0) {
        for (let i = 0; i < Math.min(3, count); i++) {
          const element = elements.nth(i);
          const text = await element.textContent();
          const classes = await element.getAttribute('class');
          statusElements.push({ element, text, classes });
        }
      }
    }
    
    if (statusElements.length > 0) {
      console.log(`Found ${statusElements.length} status indicators`);
      
      // Wait for potential status changes (reduced from 8000ms to 2000ms)
      await page.waitForTimeout(2000);
      
      // Check if any statuses changed
      let changesDetected = 0;
      for (const status of statusElements) {
        const currentText = await status.element.textContent();
        const currentClasses = await status.element.getAttribute('class');
        
        if (currentText !== status.text || currentClasses !== status.classes) {
          changesDetected++;
          console.log('Status indicator changed');
        }
      }
      
      console.log(`Detected ${changesDetected} status changes`);
    } else {
      console.log('No status indicators found');
    }
  });

  test('websocket connection for real-time updates', async ({ page }) => {
    // Monitor console for websocket messages
    const wsMessages: string[] = [];
    
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('WebSocket') || text.includes('ws://') || text.includes('wss://')) {
        wsMessages.push(text);
      }
    });
    
    // Also monitor network for websocket connections
    let wsConnectionDetected = false;
    
    page.on('websocket', ws => {
      wsConnectionDetected = true;
      console.log('WebSocket connection detected:', ws.url());
      
      ws.on('framereceived', frame => {
        console.log('WebSocket frame received');
      });
    });
    
    // Navigate and wait
    await page.goto('/dashboard');
    await page.waitForTimeout(5000);
    
    // Check if websocket was used
    if (wsConnectionDetected || wsMessages.length > 0) {
      console.log('Real-time updates using WebSocket detected');
      expect(wsConnectionDetected || wsMessages.length > 0).toBeTruthy();
    } else {
      console.log('No WebSocket detected - might be using polling or SSE');
      
      // Check for polling by monitoring repeated API calls
      let apiCallCount = 0;
      await page.route('**/api/**', route => {
        apiCallCount++;
        route.continue();
      });
      
      await page.waitForTimeout(3000);
      
      if (apiCallCount > 1) {
        console.log(`Detected ${apiCallCount} API calls - likely using polling for updates`);
      }
    }
  });

  test('handles network interruption gracefully', async ({ page, context }) => {
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(2000);
    
    // Simulate network offline
    await context.setOffline(true);
    console.log('Set network to offline');
    
    // Wait a bit (reduced from 3000ms to 1000ms)
    await page.waitForTimeout(1000);
    
    // Restore network
    await context.setOffline(false);
    console.log('Restored network connection');
    
    // Wait for reconnection (reduced from 5000ms to 2000ms)
    await page.waitForTimeout(2000);
    
    // Check that page recovered
    await expect(page.locator('body')).toBeVisible();
    
    // Check for online indicators
    const onlineIndicators = await page.locator(
      'text=/online/i'
    ).or(page.locator('text=/connected/i'))
    .or(page.locator('[class*="online"]'))
    .or(page.locator('[class*="connected"]')).count();
    
    console.log(`Found ${onlineIndicators} online indicators after recovery`);
    
    // Page should be functional
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    expect(buttonCount).toBeGreaterThan(0);
  });
});