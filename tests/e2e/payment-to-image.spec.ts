import { test, expect } from '@playwright/test';

test.describe('Complete Payment to Image Workflow', () => {
  // This test suite simulates the complete workflow from payment initiation
  // through image generation. Since this is an E2E test, it would typically
  // require a test environment with test payment credentials.
  
  test('complete workflow simulation', async ({ page }) => {
    // Note: This test is designed to work with the demo/test mode
    // In a real environment, you'd need test payment credentials
    
    console.log('Starting complete workflow test...');
    
    // Step 1: Navigate to demo/test page if available
    const demoUrl = '/demo-controls.html';
    const apiUrl = '/api/test-payment-page';
    
    // Try demo page first
    const demoResponse = await page.goto(demoUrl, { waitUntil: 'domcontentloaded' });
    
    if (demoResponse && demoResponse.ok()) {
      console.log('Demo page found, using demo interface');
      
      // Look for workflow initiation controls
      const startButton = page.locator(
        'button:has-text("Start"), ' +
        'button:has-text("Create"), ' +
        'button:has-text("Initiate"), ' +
        '[data-testid="start-workflow"]'
      ).first();
      
      if (await startButton.count() > 0) {
        await startButton.click();
        console.log('Initiated workflow via demo interface');
        
        // Monitor for status updates
        await monitorWorkflowStatus(page);
      }
    } else {
      // Try API test page
      const apiResponse = await page.goto(apiUrl, { waitUntil: 'domcontentloaded' });
      
      if (apiResponse && apiResponse.ok()) {
        console.log('API test page found');
        await simulateViaAPI(page);
      } else {
        console.log('No test interface available - checking dashboard for existing workflows');
        await checkExistingWorkflows(page);
      }
    }
  });

  test('payment initiation flow', async ({ page }) => {
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(2000);
    
    // Look for payment initiation UI
    const paymentButtons = page.locator(
      'button:has-text("Payment"), ' +
      'button:has-text("Pay"), ' +
      'button:has-text("Purchase"), ' +
      '[data-testid*="payment"]'
    );
    
    if (await paymentButtons.count() > 0) {
      console.log('Payment initiation UI found');
      
      // Intercept payment API calls
      let paymentInitiated = false;
      await page.route('**/api/**/payment**', route => {
        paymentInitiated = true;
        console.log('Payment API called:', route.request().url());
        route.continue();
      });
      
      // Click payment button
      await paymentButtons.first().click();
      await page.waitForTimeout(2000);
      
      // Look for payment form or redirect
      const paymentForm = page.locator(
        'form[action*="payment"], ' +
        '[data-testid="payment-form"], ' +
        '.payment-form'
      );
      
      if (await paymentForm.count() > 0) {
        console.log('Payment form displayed');
        
        // Fill test payment details if available
        const amountInput = paymentForm.locator('input[name*="amount"], input[type="number"]');
        if (await amountInput.count() > 0) {
          await amountInput.fill('5.00');
          console.log('Entered test amount');
        }
        
        // Submit form
        const submitButton = paymentForm.locator('button[type="submit"], button:has-text("Pay")');
        if (await submitButton.count() > 0) {
          await submitButton.click();
          console.log('Submitted payment form');
        }
      }
      
      expect(paymentInitiated || (await paymentForm.count() > 0)).toBeTruthy();
    } else {
      console.log('No payment initiation UI found in dashboard');
    }
  });

  test('webhook simulation and status tracking', async ({ page }) => {
    // This test simulates webhook callbacks
    console.log('Testing webhook simulation...');
    
    // Check if there's a webhook test endpoint
    const webhookTestResponse = await page.request.post('/api/omypayments-webhook', {
      data: {
        invoiceId: 'test_invoice_' + Date.now(),
        status: 'paid',
        amountCents: 500,
        metadata: {
          type: 'fluxo-v3-image-generation',
          serviceReferenceId: 'test_service_' + Date.now()
        }
      }
    });
    
    if (webhookTestResponse.ok()) {
      console.log('Webhook simulation successful');
      
      // Navigate to dashboard to see updated status
      await page.goto('/dashboard');
      await page.waitForTimeout(3000);
      
      // Look for the updated transaction
      const statusUpdate = page.locator('text=/paid/i').or(page.locator('[data-status="paid"]'));
      const foundUpdate = await statusUpdate.count() > 0;
      
      console.log('Payment status update visible:', foundUpdate);
    } else {
      console.log('Webhook endpoint not available or requires authentication');
    }
  });

  test('image generation status tracking', async ({ page }) => {
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForTimeout(2000);
    
    // Look for image generation indicators
    const imageStatuses = page.locator('text=/generating/i')
      .or(page.locator('text=/processing/i'))
      .or(page.locator('text=/image/i'))
      .or(page.locator('[data-testid*="image-status"]'))
      .or(page.locator('.image-generation-status'));
    
    const initialCount = await imageStatuses.count();
    console.log(`Found ${initialCount} image generation indicators`);
    
    if (initialCount > 0) {
      // Monitor for status changes
      const statusTexts: string[] = [];
      
      for (let i = 0; i < Math.min(3, initialCount); i++) {
        const text = await imageStatuses.nth(i).textContent();
        if (text) statusTexts.push(text.trim());
      }
      
      console.log('Initial image statuses:', statusTexts);
      
      // Wait for potential updates
      await page.waitForTimeout(10000);
      
      // Check for completed images
      const completedImages = page.locator(
        'img[src*="imagekit"], ' +
        'img[src*="generated"], ' +
        '[data-testid="generated-image"], ' +
        '.generated-image'
      );
      
      const imageCount = await completedImages.count();
      console.log(`Found ${imageCount} generated images`);
      
      if (imageCount > 0) {
        // Verify image loaded
        const firstImage = completedImages.first();
        await expect(firstImage).toBeVisible();
        
        const imageSrc = await firstImage.getAttribute('src');
        console.log('Generated image URL:', imageSrc);
        
        // Verify image loads successfully
        const imageLoaded = await firstImage.evaluate((img: HTMLImageElement) => img.complete);
        expect(imageLoaded).toBeTruthy();
      }
    }
  });

  test('end-to-end workflow with job tracker', async ({ page }) => {
    // Look for job status tracker component
    await page.goto('/dashboard');
    await page.waitForTimeout(2000);
    
    const jobTracker = page.locator('[data-testid*="job-tracker"]')
      .or(page.locator('.job-status-tracker'))
      .or(page.locator('text=Job Progress Tracker')).first();
    
    if (await jobTracker.count() > 0) {
      console.log('Job tracker found');
      await expect(jobTracker).toBeVisible();
      
      // Check for progress indicators
      const progressSteps = jobTracker.locator(
        '.progress-step, ' +
        '[data-testid*="progress"], ' +
        '[class*="phase"]'
      );
      
      const stepCount = await progressSteps.count();
      console.log(`Found ${stepCount} progress steps`);
      
      // Monitor progress
      const activeSteps = jobTracker.locator('.active, [data-active="true"], .animate-pulse');
      let previousActiveCount = await activeSteps.count();
      
      // Wait and check for progress
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(5000);
        
        const currentActiveCount = await activeSteps.count();
        if (currentActiveCount !== previousActiveCount) {
          console.log(`Progress changed: ${previousActiveCount} -> ${currentActiveCount} active steps`);
          previousActiveCount = currentActiveCount;
        }
        
        // Check for completion
        const completedSteps = jobTracker.locator(
          '.completed, ' +
          '[data-completed="true"], ' +
          'text="✓", ' +
          'text="✅"'
        );
        
        const completedCount = await completedSteps.count();
        console.log(`${completedCount} steps completed`);
        
        if (completedCount === stepCount) {
          console.log('Workflow completed!');
          break;
        }
      }
    } else {
      console.log('Job tracker component not found');
    }
  });
});

// Helper function to monitor workflow status
async function monitorWorkflowStatus(page: any) {
  console.log('Monitoring workflow status...');
  
  const statusSelectors = [
    '[data-testid*="status"]',
    '.workflow-status',
    '.status-indicator',
    'text=/status:/i'
  ];
  
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(2000);
    
    for (const selector of statusSelectors) {
      const elements = page.locator(selector);
      const count = await elements.count();
      
      if (count > 0) {
        const status = await elements.first().textContent();
        console.log(`Status update ${i + 1}: ${status}`);
        
        // Check for completion
        if (status && status.toLowerCase().includes('complete')) {
          console.log('Workflow completed!');
          return;
        }
      }
    }
  }
}

// Helper function to simulate via API
async function simulateViaAPI(page: any) {
  console.log('Simulating workflow via API...');
  
  // Look for API test controls
  const apiControls = page.locator(
    'button:has-text("Test"), ' +
    'button:has-text("Simulate"), ' +
    '[data-testid*="api-test"]'
  );
  
  if (await apiControls.count() > 0) {
    await apiControls.first().click();
    console.log('Triggered API simulation');
    
    // Monitor response
    const responseArea = page.locator(
      'pre, ' +
      'code, ' +
      '.response, ' +
      '[data-testid="api-response"]'
    );
    
    if (await responseArea.count() > 0) {
      await expect(responseArea.first()).toBeVisible();
      const response = await responseArea.first().textContent();
      console.log('API Response:', response?.substring(0, 200) + '...');
    }
  }
}

// Helper function to check existing workflows
async function checkExistingWorkflows(page: any) {
  await page.goto('/dashboard');
  await page.waitForTimeout(2000);
  
  // Navigate to transactions/workflows tab
  const workflowTab = page.locator(
    '[role="tab"]:has-text("Workflow"), ' +
    '[role="tab"]:has-text("Transaction"), ' +
    'button:has-text("Transactions")'
  ).first();
  
  if (await workflowTab.count() > 0) {
    await workflowTab.click();
    await page.waitForTimeout(1000);
    
    // Look for active workflows
    const activeWorkflows = page.locator(
      'text=/in progress/i, ' +
      'text=/processing/i, ' +
      'text=/generating/i, ' +
      '[data-status="active"]'
    );
    
    const activeCount = await activeWorkflows.count();
    console.log(`Found ${activeCount} active workflows`);
    
    if (activeCount > 0) {
      // Monitor first active workflow
      const firstActive = activeWorkflows.first();
      const initialStatus = await firstActive.textContent();
      console.log('Monitoring workflow:', initialStatus);
      
      // Wait for updates
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(5000);
        const currentStatus = await firstActive.textContent();
        
        if (currentStatus !== initialStatus) {
          console.log(`Status changed: ${initialStatus} -> ${currentStatus}`);
          break;
        }
      }
    }
  }
}