// tests/setup.ts
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, afterAll } from 'vitest';
import { cleanup } from '@testing-library/react';
import { server } from './__mocks__/msw/server';

// Start MSW server before all tests
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

// Reset handlers after each test
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

// Clean up after all tests
afterAll(() => server.close());

// Mock environment variables for tests
(globalThis as any).process.env.NODE_ENV = 'test';
(globalThis as any).process.env.NEXT_PUBLIC_CONVEX_URL = 'https://test.convex.cloud';
(globalThis as any).process.env.OMYPAYMENTS_TEST_MODE = 'true';
(globalThis as any).process.env.OPENAI_API_KEY = 'mock_openai_key';
(globalThis as any).process.env.IMAGEKIT_PRIVATE_KEY = 'mock_imagekit_key';
(globalThis as any).process.env.IMAGEKIT_PUBLIC_KEY = 'mock_imagekit_public_key';
(globalThis as any).process.env.IMAGEKIT_URL_ENDPOINT = 'https://ik.imagekit.io/test';

// Suppress console errors during tests unless explicitly needed
const originalError = console.error;
beforeAll(() => {
  console.error = (...args: unknown[]) => {
    // Ignore React act() warnings in tests
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Warning: An update to')
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});