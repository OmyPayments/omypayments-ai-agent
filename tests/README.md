# Fluxo-V3 Testing Documentation

## Overview

This document outlines the testing philosophy, architecture, and guidelines for the Fluxo-V3 project. We follow the Testing Trophy model, emphasizing integration tests while maintaining comprehensive unit and E2E test coverage.

## Testing Philosophy

### The Testing Trophy
```
       /\         E2E Tests (5%)
      /  \        - Critical user journeys
     /    \       - Smoke tests
    /------\      
   / Integr \     Integration Tests (35%)
  / ation   \    - API routes, workflows
 /   Tests   \   - Component interactions
/--------------\  
/  Unit Tests  \  Unit Tests (60%)
/               \ - Business logic, utilities
-----------------  - Component rendering
```

### Key Principles

1. **Test Behavior, Not Implementation**: Focus on what the code does, not how it does it
2. **Co-location**: Keep tests close to the code they test
3. **Fast Feedback**: Unit tests should run in milliseconds, integration in seconds
4. **Meaningful Coverage**: Quality over quantity - test critical paths thoroughly
5. **Maintainable Tests**: Tests should be easy to understand and update

## Test Structure

```
fluxo-v3/
├── lib/
│   ├── utils.ts
│   └── utils.test.ts              # Co-located unit test
├── components/
│   └── dashboard/
│       ├── SystemMetricsOverview.tsx
│       └── SystemMetricsOverview.test.tsx  # Co-located component test
├── mcp/
│   └── tools/
│       ├── initiatePayment.ts
│       └── initiatePayment.test.ts  # Co-located unit test
└── tests/
    ├── setup.ts                   # Global test setup
    ├── setupReact.ts             # React-specific setup
    ├── __mocks__/                # Mock infrastructure
    │   ├── convex.ts
    │   ├── fs.ts
    │   └── msw/
    │       └── handlers.ts       # MSW API mocks
    ├── integration/              # Integration tests
    │   ├── payment-flow.integration.test.ts
    │   └── mcp-server.integration.test.ts
    ├── e2e/                      # End-to-end tests
    │   ├── dashboard-smoke.spec.ts
    │   └── payment-to-image.spec.ts
    └── benchmarks/               # Performance tests
        └── performance.bench.ts
```

## Running Tests

### All Tests
```bash
# Run all tests once
pnpm run test

# Run tests in watch mode (development)
pnpm run test:watch

# Run tests with coverage
pnpm run test:coverage

# Run tests with UI (debugging)
pnpm run test -- --ui
```

### Specific Test Types
```bash
# Unit tests only
pnpm run test:unit

# Integration tests only
pnpm run test:integration

# E2E tests
pnpm run test:e2e

# E2E tests with UI mode
pnpm run test:e2e:ui
```

### Running Specific Files
```bash
# Run a specific test file
pnpm run test lib/utils.test.ts

# Run tests matching a pattern
pnpm run test -- --grep "payment"

# Run tests in a specific directory
pnpm run test components/dashboard
```

## Writing Tests

### Unit Tests

Unit tests focus on individual functions, classes, or components in isolation.

```typescript
// lib/utils.test.ts
import { describe, it, expect } from 'vitest';
import { formatCurrency } from './utils';

describe('formatCurrency', () => {
  it('formats positive amounts correctly', () => {
    expect(formatCurrency(1234.56)).toBe('$1,234.56');
  });

  it('handles zero amount', () => {
    expect(formatCurrency(0)).toBe('$0.00');
  });

  it('rounds to 2 decimal places', () => {
    expect(formatCurrency(1.999)).toBe('$2.00');
  });
});
```

### Component Tests

Component tests verify React components render correctly and handle user interactions.

```typescript
// components/dashboard/Button.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './Button';

describe('Button', () => {
  it('renders with correct text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click me</Button>);
    
    fireEvent.click(screen.getByText('Click me'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('is disabled when disabled prop is true', () => {
    render(<Button disabled>Click me</Button>);
    expect(screen.getByText('Click me')).toBeDisabled();
  });
});
```

### Integration Tests

Integration tests verify multiple parts of the system work together correctly.

```typescript
// tests/integration/payment-flow.integration.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { server } from '../__mocks__/msw/server';
import { initiatePayment } from '../../mcp/tools/initiatePayment';

describe('Payment Flow Integration', () => {
  beforeAll(() => {
    server.listen();
  });

  it('completes payment flow from initiation to confirmation', async () => {
    // Initiate payment
    const result = await initiatePayment({
      amount: 5.00,
      currency: 'USD',
      description: 'Test payment',
    });

    expect(result.success).toBe(true);
    expect(result.invoiceId).toBeDefined();

    // Verify payment was stored
    const payment = await getPaymentStatus(result.invoiceId);
    expect(payment.status).toBe('pending');
  });
});
```

### E2E Tests

E2E tests verify complete user workflows through the actual UI.

```typescript
// tests/e2e/dashboard-smoke.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Dashboard Smoke Tests', () => {
  test('dashboard loads and displays main sections', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Wait for dashboard to load
    await expect(page.locator('main')).toBeVisible();
    
    // Check main sections exist
    await expect(page.locator('text=System Overview')).toBeVisible();
    await expect(page.locator('[role="tablist"]')).toBeVisible();
    
    // Verify tabs are clickable
    const transactionsTab = page.locator('text=Transactions');
    await transactionsTab.click();
    await expect(page.locator('table, [role="table"]')).toBeVisible();
  });
});
```

## Mock Infrastructure

### MSW (Mock Service Worker)

We use MSW for mocking HTTP requests in tests:

```typescript
// tests/__mocks__/msw/handlers.ts
import { http, HttpResponse } from 'msw';

export const handlers = [
  http.post('https://sandbox.omypayments.com/api/v1/invoices', () => {
    return HttpResponse.json({
      id: 'test_invoice_123',
      status: 'pending',
      amount: 500,
      currency: 'USD',
    });
  }),

  http.post('https://api.openai.com/v1/images/generations', () => {
    return HttpResponse.json({
      data: [{
        url: 'https://test-image.jpg',
      }],
    });
  }),
];
```

### Convex Mocks

For unit and integration tests, we mock Convex operations:

```typescript
// tests/__mocks__/convex.ts
import { vi } from 'vitest';

export const mockConvexClient = {
  mutation: vi.fn().mockResolvedValue({}),
  query: vi.fn().mockResolvedValue([]),
  action: vi.fn().mockResolvedValue({}),
};

vi.mock('../convex/_generated/api', () => ({
  api: {
    payments: {
      create: 'payments:create',
      updateStatus: 'payments:updateStatus',
    },
    workflows: {
      create: 'workflows:create',
      addEvent: 'workflows:addEvent',
    },
  },
}));
```

## Test Data Factories

Use factories to create consistent test data:

```typescript
// tests/factories/payment.ts
export function createMockPayment(overrides = {}) {
  return {
    _id: 'payment_123',
    _creationTime: Date.now(),
    invoiceId: 'inv_123',
    serviceReferenceId: 'ref_123',
    status: 'pending',
    amountCents: 500,
    currency: 'USD',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

// Usage in tests
const payment = createMockPayment({ status: 'completed' });
```

## Debugging Tests

### Vitest UI

Use the Vitest UI for visual debugging:

```bash
pnpm run test -- --ui
```

This opens a browser interface where you can:
- See all tests and their status
- Run individual tests
- View test output and errors
- Debug with browser DevTools

### Console Logging

Add console.log statements to debug test execution:

```typescript
it('processes payment correctly', async () => {
  const payment = await initiatePayment({ amount: 5.00 });
  console.log('Payment result:', payment);
  
  expect(payment.success).toBe(true);
});
```

### Playwright Inspector

Debug E2E tests with Playwright Inspector:

```bash
# Run with headed browser and inspector
pnpm run test:e2e -- --debug

# Run specific test with inspector
pnpm run test:e2e dashboard-smoke.spec.ts --debug
```

### VSCode Integration

1. Install the Vitest extension for VSCode
2. Tests will show inline run/debug buttons
3. Set breakpoints and debug directly in VSCode

## Common Testing Patterns

### Testing Async Operations

```typescript
it('handles async operations', async () => {
  const result = await someAsyncFunction();
  expect(result).toBeDefined();
});

it('handles promises', () => {
  return expect(somePromiseFunction()).resolves.toBe('success');
});

it('handles errors', async () => {
  await expect(failingFunction()).rejects.toThrow('Error message');
});
```

### Testing with Time

```typescript
import { vi } from 'vitest';

it('handles time-based operations', () => {
  vi.useFakeTimers();
  
  const callback = vi.fn();
  setTimeout(callback, 1000);
  
  vi.advanceTimersByTime(1000);
  expect(callback).toHaveBeenCalled();
  
  vi.useRealTimers();
});
```

### Testing React Hooks

```typescript
import { renderHook, act } from '@testing-library/react';
import { useCounter } from './useCounter';

it('increments counter', () => {
  const { result } = renderHook(() => useCounter());
  
  expect(result.current.count).toBe(0);
  
  act(() => {
    result.current.increment();
  });
  
  expect(result.current.count).toBe(1);
});
```

## Troubleshooting

### Common Issues

1. **Tests timing out**
   - Increase timeout: `it('test', { timeout: 10000 }, async () => {})`
   - Check for missing await statements
   - Verify mock responses are set up correctly

2. **Cannot find module**
   - Check import paths and aliases
   - Ensure TypeScript paths are configured in vitest.config.ts
   - Verify the module is not in an excluded directory

3. **React component not rendering**
   - Check if component needs providers (Context, Router, etc.)
   - Verify all required props are passed
   - Use screen.debug() to see rendered output

4. **Flaky E2E tests**
   - Add explicit waits: `await page.waitForSelector('.element')`
   - Use stable selectors (data-testid over classes)
   - Check for race conditions in async operations

### Performance Issues

If tests are running slowly:

1. **Check for unnecessary setup**
   - Move expensive setup to beforeAll instead of beforeEach
   - Use test.concurrent for independent tests

2. **Optimize imports**
   - Import only what you need
   - Avoid importing large libraries in test files

3. **Profile tests**
   ```bash
   pnpm run test -- --reporter=verbose --no-coverage
   ```

## Best Practices

### DO:
- ✅ Write descriptive test names that explain the behavior
- ✅ Use data-testid attributes for E2E test selectors
- ✅ Keep tests focused on one behavior
- ✅ Use beforeEach/afterEach for test isolation
- ✅ Mock external dependencies
- ✅ Test edge cases and error scenarios

### DON'T:
- ❌ Test implementation details
- ❌ Use arbitrary timeouts - wait for specific conditions
- ❌ Share state between tests
- ❌ Test third-party libraries
- ❌ Write tests that depend on test execution order
- ❌ Leave console.log statements in committed tests

## CI/CD Integration

Tests run automatically on:
- Every push to main/develop branches
- Every pull request
- Can be triggered manually via GitHub Actions

The CI pipeline:
1. Runs linting
2. Runs unit tests with coverage
3. Runs integration tests
4. Runs E2E tests
5. Generates coverage reports
6. Posts results to PR

Coverage thresholds:
- Overall: 85% coverage required
- Per-file: 90% coverage required
- Branches: 80% coverage required

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [Playwright Documentation](https://playwright.dev/)
- [MSW Documentation](https://mswjs.io/)
- [Testing Trophy Article](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)