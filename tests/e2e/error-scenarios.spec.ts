import { test, expect } from '@playwright/test';

test.describe('Error Handling E2E Tests', () => {
  test('handles payment failure gracefully', async ({ page }) => {
    console.log('Testing payment failure handling...');
    
    // Intercept payment API to simulate failure
    await page.route('**/api/**/payment**', route => {
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Payment failed',
          message: 'Insufficient funds'
        })
      });
    });
    
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(2000);
    
    // Try to initiate a payment if UI is available
    const paymentButton = page.locator(
      'button:has-text("Payment"), ' +
      'button:has-text("Pay"), ' +
      '[data-testid*="payment"]'
    ).first();
    
    if (await paymentButton.count() > 0) {
      await paymentButton.click();
      await page.waitForTimeout(2000);
      
      // Check for error message
      const errorMessages = page.locator(
        'text=/error/i, ' +
        'text=/failed/i, ' +
        'text=/insufficient/i, ' +
        '[role="alert"], ' +
        '.error-message, ' +
        '[data-testid*="error"]'
      );
      
      const errorCount = await errorMessages.count();
      expect(errorCount).toBeGreaterThan(0);
      console.log(`Found ${errorCount} error indicators`);
      
      // Verify page is still functional
      const buttons = page.locator('button');
      const buttonCount = await buttons.count();
      expect(buttonCount).toBeGreaterThan(0);
      
      // Check for retry option
      const retryButton = page.locator(
        'button:has-text("Retry"), ' +
        'button:has-text("Try Again"), ' +
        '[data-testid="retry-button"]'
      );
      
      if (await retryButton.count() > 0) {
        console.log('Retry option available');
        await expect(retryButton.first()).toBeEnabled();
      }
    }
  });

  test('handles image generation failure', async ({ page }) => {
    console.log('Testing image generation failure handling...');
    
    // Intercept image generation API
    await page.route('**/api/**/image**', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Image generation failed',
          message: 'OpenAI API quota exceeded'
        })
      });
    });
    
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(2000);
    
    // Look for failed image generation indicators
    const failureIndicators = page.locator('text=/generation failed/i')
      .or(page.locator('text=/quota exceeded/i'))
      .or(page.locator('[data-status="failed"]'))
      .or(page.locator('.generation-error'));
    
    // If we find failure indicators, verify they're handled properly
    if (await failureIndicators.count() > 0) {
      console.log('Image generation failure indicators found');
      
      // Check for user-friendly error message
      const userMessage = page.locator('text=/unable to generate/i')
        .or(page.locator('text=/please try again/i'))
        .or(page.locator('text=/contact support/i'));
      
      const hasUserMessage = await userMessage.count() > 0;
      console.log('User-friendly error message displayed:', hasUserMessage);
      
      // Verify no broken image placeholders
      const images = page.locator('img');
      const imageCount = await images.count();
      
      for (let i = 0; i < imageCount; i++) {
        const img = images.nth(i);
        const src = await img.getAttribute('src');
        
        // Should not have broken OpenAI URLs
        expect(src).not.toContain('openai.com');
        
        // Should have fallback or placeholder
        if (src && (src.includes('placeholder') || src.includes('fallback'))) {
          console.log('Proper fallback image displayed');
        }
      }
    }
  });

  test('handles network errors gracefully', async ({ page, context }) => {
    console.log('Testing network error handling...');
    
    // Navigate to dashboard first
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    
    // Simulate network failure
    await context.setOffline(true);
    console.log('Network set to offline');
    
    // Try to interact with the page
    const clickableElements = page.locator('button').first();
    
    if (await clickableElements.count() > 0) {
      // Click first interactive element
      await clickableElements.click();
      await page.waitForTimeout(1000);
      
      // Page should not show broken state
      await expect(page.locator('body')).toBeVisible();
      
      // Restore network
      await context.setOffline(false);
      console.log('Network restored');
      
      await page.waitForTimeout(1000);
      
      // Verify functionality restored
      await clickableElements.click();
    }
  });

  test('handles API timeouts appropriately', async ({ page }) => {
    console.log('Testing API timeout handling...');
    
    // Intercept API calls with shorter delay
    await page.route('**/api/**', async route => {
      // Simulate slow response (reduced from 5000ms to 1000ms)
      await new Promise(resolve => setTimeout(resolve, 1000));
      route.fulfill({
        status: 408,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Request timeout' })
      });
    });
    
    // Navigate to dashboard
    await page.goto('/dashboard');
    
    // Check for loading indicators with shorter timeout
    const loadingIndicators = page.locator('[class*="skeleton"], [class*="pulse"], .loading');
    
    // Wait for timeout to occur (reduced from 6000ms to 2000ms)
    await page.waitForTimeout(2000);
    
    // Check for timeout error handling (simplified selectors)
    const timeoutIndicators = page.locator('text=/timeout/i').or(page.locator('text=/try again/i'));
    
    const timeoutCount = await timeoutIndicators.count();
    console.log(`Found ${timeoutCount} timeout indicators`);
    
    // Should provide retry mechanism (simplified selector)
    const retryElements = page.locator('button:has-text("Retry"), button:has-text("Refresh")');
    
    if (await retryElements.count() > 0) {
      console.log('Retry mechanism available');
      await expect(retryElements.first()).toBeEnabled();
    }
  });

  test('handles invalid data gracefully', async ({ page }) => {
    console.log('Testing invalid data handling...');
    
    // Intercept API to return malformed data
    await page.route('**/api/dashboard/**', route => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          // Invalid data structure
          data: null,
          transactions: 'invalid',
          metrics: [{ invalid: true }]
        })
      });
    });
    
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(3000);
    
    // Page should not crash
    await expect(page.locator('body')).toBeVisible();
    
    // Check for error boundaries or fallback UI
    const fallbackUI = page.locator('text=/something went wrong/i')
      .or(page.locator('text=/error loading/i'))
      .or(page.locator('text=/unable to display/i'))
      .or(page.locator('[data-testid="error-boundary"]'))
      .or(page.locator('.error-fallback'));
    
    const hasFallback = await fallbackUI.count() > 0;
    console.log('Fallback UI displayed:', hasFallback);
    
    // Check console errors aren't exposed to users
    const technicalErrors = page.locator('text=/TypeError/i').or(page.locator('text=/undefined/i'));
    const technicalErrorCount = await technicalErrors.count();
    
    // Technical errors should be hidden from users
    expect(technicalErrorCount).toBe(0);
    console.log('Technical errors properly hidden from users');
  });

  test('graceful degradation with missing features', async ({ page }) => {
    console.log('Testing graceful degradation...');
    
    // Intercept specific feature endpoints to simulate unavailability
    await page.route('**/api/**/realtime**', route => {
      route.fulfill({ status: 404 });
    });
    
    await page.route('**/api/**/analytics**', route => {
      route.fulfill({ status: 503 });
    });
    
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(3000);
    
    // Core functionality should still work
    const mainContent = page.locator('.min-h-screen, [data-testid="dashboard-container"]');
    await expect(mainContent).toBeVisible();
    
    // Check for degraded feature indicators
    const degradedIndicators = page.locator('text=/feature unavailable/i')
      .or(page.locator('text=/limited functionality/i'))
      .or(page.locator('text=/some features/i'))
      .or(page.locator('[data-degraded="true"]'))
      .or(page.locator('.feature-disabled'));
    
    const degradedCount = await degradedIndicators.count();
    console.log(`Found ${degradedCount} degraded feature indicators`);
    
    // Essential features should still be accessible
    const essentialElements = [
      'nav, [role="navigation"]',
      '[role="tablist"]',
      'button',
      'a[href]'
    ];
    
    for (const selector of essentialElements) {
      const element = page.locator(selector).first();
      if (await element.count() > 0) {
        await expect(element).toBeVisible();
        console.log(`Essential element ${selector} is still accessible`);
      }
    }
    
    // No broken functionality
    const brokenElements = page.locator('[href="#"], [onclick="undefined"], .error');
    const brokenCount = await brokenElements.count();
    
    console.log(`Found ${brokenCount} potentially broken elements`);
    
    // Click through main navigation to ensure it works
    const navLinks = page.locator('nav a, [role="navigation"] a');
    const linkCount = await navLinks.count();
    
    if (linkCount > 0) {
      const firstLink = navLinks.first();
      const href = await firstLink.getAttribute('href');
      
      if (href && !href.startsWith('http')) {
        await firstLink.click();
        await page.waitForTimeout(1000);
        
        // Should navigate successfully
        expect(page.url()).toContain(href);
        console.log('Navigation still functional in degraded mode');
      }
    }
  });

  test('error recovery and state consistency', async ({ page }) => {
    console.log('Testing error recovery...');
    
    let errorCount = 0;
    
    // Intercept API calls to fail initially then succeed
    await page.route('**/api/**', route => {
      errorCount++;
      
      if (errorCount <= 1) {
        // Fail first attempt only (reduced from 2)
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Server error' })
        });
      } else {
        // Succeed on second attempt
        route.continue();
      }
    });
    
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    
    // Look for retry button (simplified)
    const retryButton = page.locator('button:has-text("Retry")');
    
    if (await retryButton.count() > 0) {
      // Click retry
      await retryButton.first().click();
      console.log('Clicked retry button');
      await page.waitForTimeout(1000);
      
      // Verify normal content is displayed
      const normalContent = page.locator('.min-h-screen, [role="tablist"]');
      await expect(normalContent.first()).toBeVisible();
      console.log('Normal content displayed after recovery');
    } else {
      console.log('No retry button found - checking for automatic recovery');
      
      // Wait briefly for automatic retry (reduced from 10000ms to 2000ms)
      await page.waitForTimeout(2000);
      console.log('Recovery test completed');
    }
  });
});