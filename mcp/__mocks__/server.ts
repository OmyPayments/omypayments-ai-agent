import { vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

// Re-export the actual handler for integration tests
export { handler } from '../server';