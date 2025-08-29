import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateImageAfterPayment, generateImageAfterPaymentInputSchema } from './generateImage';
import { handleGetPaymentStatus } from './getPaymentStatus';
import { convex } from '../../lib/convexClient';
import { getBaseUrl } from '../../lib/utils';
import { randomUUID } from 'crypto';

// Mock dependencies
vi.mock('./getPaymentStatus');
vi.mock('../../lib/convexClient', () => ({
  convex: {
    mutation: vi.fn(),
  },
}));
vi.mock('../../lib/utils');
vi.mock('../../convex/_generated/api', () => ({
  api: {
    imageJobs: {
      createImageJob: 'mocked-create-image-job',
    },
  },
}));

// Mock crypto.randomUUID
vi.mock('crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('crypto')>();
  return {
    ...actual,
    randomUUID: vi.fn(() => 'mock-uuid-1234'),
  };
});

// Mock queueMicrotask
const originalQueueMicrotask = global.queueMicrotask;
let mockQueueMicrotask: ReturnType<typeof vi.fn>;
let queuedTasks: Array<() => void> = [];

describe('generateImage', () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let originalFetch: typeof global.fetch;
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    // Set up default mocks
    vi.mocked(getBaseUrl).mockReturnValue('http://localhost:3000');
    vi.mocked(randomUUID).mockReturnValue('550e8400-e29b-41d4-a716-446655440000');
    
    // Save original fetch and create mock
    originalFetch = global.fetch;
    mockFetch = vi.fn();
    global.fetch = mockFetch;
    
    // Mock queueMicrotask to capture and execute tasks synchronously
    queuedTasks = [];
    mockQueueMicrotask = vi.fn((task) => {
      queuedTasks.push(task);
    });
    global.queueMicrotask = mockQueueMicrotask;
    
    // Spy on console methods
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    global.queueMicrotask = originalQueueMicrotask;
    global.fetch = originalFetch;
    queuedTasks = [];
  });

  describe('Input Schema Validation', () => {
    it('should validate correct input', () => {
      const validInput = {
        prompt: 'A beautiful sunset over mountains',
        paymentConfirmationReference: 'payment-123',
      };

      const result = generateImageAfterPaymentInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should reject missing prompt', () => {
      const invalidInput = {
        paymentConfirmationReference: 'payment-123',
      };

      const result = generateImageAfterPaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject missing paymentConfirmationReference', () => {
      const invalidInput = {
        prompt: 'A beautiful sunset',
      };

      const result = generateImageAfterPaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject non-string values', () => {
      const invalidInput = {
        prompt: 123,
        paymentConfirmationReference: true,
      };

      const result = generateImageAfterPaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });
  });

  describe('Payment Verification', () => {
    it('should reject when payment is not confirmed', async () => {
      vi.mocked(handleGetPaymentStatus).mockResolvedValueOnce({
        status: 'PENDING_USER_PAYMENT',
        serviceReferenceId: 'payment-123',
      });

      const result = await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      expect(result).toMatchObject({
        status: 'PAYMENT_NOT_CONFIRMED',
        imageUrl: 'https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Payment+Required',
        message: 'Payment not confirmed. Status: PENDING_USER_PAYMENT',
      });

      expect(result.jobId).toMatch(/^no_payment_\d+$/);
      expect(vi.mocked(convex.mutation)).not.toHaveBeenCalled();
    });

    it('should reject when payment status is FAILED', async () => {
      vi.mocked(handleGetPaymentStatus).mockResolvedValueOnce({
        status: 'FAILED',
        serviceReferenceId: 'payment-456',
      });

      const result = await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-456',
      });

      expect(result.status).toBe('PAYMENT_NOT_CONFIRMED');
      expect(result.message).toContain('Status: FAILED');
    });

    it('should reject when payment status is UNKNOWN', async () => {
      vi.mocked(handleGetPaymentStatus).mockResolvedValueOnce({
        status: 'UNKNOWN',
        serviceReferenceId: 'payment-789',
      });

      const result = await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-789',
      });

      expect(result.status).toBe('PAYMENT_NOT_CONFIRMED');
      expect(result.message).toContain('Status: UNKNOWN');
    });
  });

  describe('Job Creation', () => {
    beforeEach(() => {
      // Set up successful payment verification
      vi.mocked(handleGetPaymentStatus).mockResolvedValue({
        status: 'PAID',
        serviceReferenceId: 'payment-123',
      });
    });

    it('should create image generation job when payment is confirmed', async () => {
      const mockJobDbId = 'convex-job-id-123';
      vi.mocked(convex.mutation).mockResolvedValueOnce(mockJobDbId);
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ processedJobs: 1 }),
      });

      const result = await generateImageAfterPayment.execute({
        prompt: 'A beautiful sunset',
        paymentConfirmationReference: 'payment-123',
      });

      expect(result).toMatchObject({
        status: 'IMAGE_GENERATION_STARTED',
        imageUrl: '',
        estimatedCompletionTime: '30-60 seconds',
      });

      expect(result.jobId).toMatch(/^img_\d+_[a-f0-9]{8}$/);
      expect(result.message).toContain('Image generation job created');

      // Verify Convex mutation was called correctly
      expect(vi.mocked(convex.mutation)).toHaveBeenCalledWith(
        expect.anything(), // api.imageJobs.createImageJob
        {
          jobId: result.jobId,
          serviceReferenceId: 'payment-123',
          prompt: 'A beautiful sunset',
          maxAttempts: 3,
        }
      );
    });

    it('should handle Convex mutation errors', async () => {
      const mockError = new Error('Convex database error');
      vi.mocked(convex.mutation).mockRejectedValueOnce(mockError);

      const result = await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      expect(result).toMatchObject({
        status: 'IMAGE_GENERATION_FAILED',
        imageUrl: 'https://placehold.co/1024x1024/FF6B6B/FFFFFF/jpeg?text=Job+Creation+Failed',
        message: 'Failed to create image generation job: Convex database error',
      });

      expect(result.jobId).toMatch(/^error_\d+$/);
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ [Async] Error creating image generation job:',
        mockError
      );
    });

    it('should handle non-Error objects in catch', async () => {
      vi.mocked(convex.mutation).mockRejectedValueOnce('String error');

      const result = await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      expect(result.status).toBe('IMAGE_GENERATION_FAILED');
      expect(result.message).toContain('Unknown error');
    });
  });

  describe('Background Processing Trigger', () => {
    beforeEach(() => {
      vi.mocked(handleGetPaymentStatus).mockResolvedValue({
        status: 'PAID',
        serviceReferenceId: 'payment-123',
      });
      vi.mocked(convex.mutation).mockResolvedValue('job-db-id');
    });

    it('should trigger background processing after job creation', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ processedJobs: 1 }),
      });

      await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      // Verify queueMicrotask was called
      expect(mockQueueMicrotask).toHaveBeenCalled();
      expect(queuedTasks).toHaveLength(1);

      // Execute the queued task
      await queuedTasks[0]();

      // Verify fetch was called to trigger processing
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/process-image-jobs',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'User-Agent': 'FluxoV3-AutoTrigger-Fixed',
            'X-Trigger-Source': 'job-creation',
          }),
        })
      );
    });

    it('should handle background trigger failures gracefully', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      // Job should still be created successfully
      expect(result.status).toBe('IMAGE_GENERATION_STARTED');
      
      // Execute the queued task to trigger the error
      await queuedTasks[0]();
      
      // Error should be logged but not thrown
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('All attempts failed')
      );
    });

    it('should retry background trigger on failure', async () => {
      // First attempt fails, second succeeds
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ processedJobs: 1 }),
        });

      await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      // Execute the queued task
      await queuedTasks[0]();

      // Should have made 2 attempts
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Background processing triggered successfully on attempt 2')
      );
    });

    it('should use dynamic base URL for trigger', async () => {
      vi.mocked(getBaseUrl).mockReturnValue('https://production.com');
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ processedJobs: 1 }),
      });

      await generateImageAfterPayment.execute({
        prompt: 'Test prompt',
        paymentConfirmationReference: 'payment-123',
      });

      // Execute the queued task
      await queuedTasks[0]();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://production.com/api/process-image-jobs',
        expect.any(Object)
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long prompts', async () => {
      vi.mocked(handleGetPaymentStatus).mockResolvedValue({
        status: 'PAID',
        serviceReferenceId: 'payment-123',
      });
      vi.mocked(convex.mutation).mockResolvedValue('job-id');
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ processedJobs: 1 }),
      });

      const longPrompt = 'A'.repeat(1000);
      const result = await generateImageAfterPayment.execute({
        prompt: longPrompt,
        paymentConfirmationReference: 'payment-123',
      });

      expect(result.status).toBe('IMAGE_GENERATION_STARTED');
      expect(vi.mocked(convex.mutation)).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          prompt: longPrompt,
        })
      );
    });

    it('should handle special characters in prompt', async () => {
      vi.mocked(handleGetPaymentStatus).mockResolvedValue({
        status: 'PAID',
        serviceReferenceId: 'payment-123',
      });
      vi.mocked(convex.mutation).mockResolvedValue('job-id');
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ processedJobs: 1 }),
      });

      const specialPrompt = 'Test "prompt" with <special> characters & symbols!';
      const result = await generateImageAfterPayment.execute({
        prompt: specialPrompt,
        paymentConfirmationReference: 'payment-123',
      });

      expect(result.status).toBe('IMAGE_GENERATION_STARTED');
    });
  });
});