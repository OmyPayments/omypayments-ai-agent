import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getImageGenerationStatus, getImageGenerationStatusInputSchema } from './getImageGenerationStatus';
import { convex } from '../../lib/convexClient';

// Mock dependencies
vi.mock('../../lib/convexClient', () => ({
  convex: {
    query: vi.fn(),
  },
}));

vi.mock('../../convex/_generated/api', () => ({
  api: {
    imageJobs: {
      getJobStatus: 'mocked-get-job-status',
      getJobByServiceRef: 'mocked-get-job-by-service-ref',
    },
  },
}));

describe('getImageGenerationStatus', () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    // Spy on console methods
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe('Input Schema Validation', () => {
    it('should validate input with jobId', () => {
      const validInput = {
        jobId: 'img_123456_abcd1234',
      };

      const result = getImageGenerationStatusInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should validate input with serviceReferenceId', () => {
      const validInput = {
        serviceReferenceId: 'payment-123',
      };

      const result = getImageGenerationStatusInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should validate input with both jobId and serviceReferenceId', () => {
      const validInput = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
      };

      const result = getImageGenerationStatusInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should reject input without jobId or serviceReferenceId', () => {
      const invalidInput = {};

      const result = getImageGenerationStatusInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Either jobId or serviceReferenceId must be provided');
      }
    });
  });

  describe('Job Lookup by ID', () => {
    it('should find job by jobId', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'PENDING',
        prompt: 'A beautiful sunset',
        attemptCount: 0,
        maxAttempts: 3,
        createdAt: Date.now() - 5000,
        processingTimeMs: 0,
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.jobId).toBe('img_123456_abcd1234');
      expect(result.status).toBe('PENDING');
      expect(result.message).toContain('queued and waiting to be processed');
      if (result.status === 'PENDING') {
        expect(result.estimatedCompletionTime).toBe('30-60 seconds');
      }

      expect(convex.query).toHaveBeenCalledWith(
        expect.anything(), // api.imageJobs.getJobStatus
        { jobId: 'img_123456_abcd1234' }
      );
    });

    it('should find job by serviceReferenceId', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-456',
        status: 'PROCESSING',
        prompt: 'A mountain landscape',
        attemptCount: 1,
        maxAttempts: 3,
        createdAt: Date.now() - 30000,
        processingTimeMs: 15000,
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        serviceReferenceId: 'payment-456',
      });

      expect(result.serviceReferenceId).toBe('payment-456');
      expect(result.status).toBe('PROCESSING');
      expect(result.message).toContain('currently in progress (15s elapsed)');
      if (result.status === 'PROCESSING') {
        expect(result.estimatedCompletionTime).toContain('seconds remaining');
      }

      expect(convex.query).toHaveBeenCalledWith(
        expect.anything(), // api.imageJobs.getJobByServiceRef
        { serviceReferenceId: 'payment-456' }
      );
    });

    it('should handle job not found', async () => {
      vi.mocked(convex.query).mockResolvedValueOnce(null);

      const result = await getImageGenerationStatus.execute({
        jobId: 'non-existent-job',
      });

      expect(result.status).toBe('NOT_FOUND');
      expect(result.message).toContain('Image generation job not found');
      expect(result.jobId).toBe('non-existent-job');
    });
  });

  describe('Status-Specific Responses', () => {
    it('should handle PENDING status correctly', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'PENDING',
        prompt: 'Test prompt',
        attemptCount: 0,
        maxAttempts: 3,
        createdAt: Date.now() - 10000,
        processingTimeMs: 0,
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('PENDING');
      expect(result.message).toContain('queued and waiting');
      expect(result.message).toContain('10 seconds ago');
      if (result.status === 'PENDING') {
        expect(result.estimatedCompletionTime).toBe('30-60 seconds');
        expect(result.imageUrl).toBeUndefined();
        expect(result.errorMessage).toBeUndefined();
      }
    });

    it('should handle PROCESSING status correctly', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'PROCESSING',
        prompt: 'Test prompt',
        attemptCount: 1,
        maxAttempts: 3,
        createdAt: Date.now() - 45000,
        processingTimeMs: 20000,
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('PROCESSING');
      expect(result.message).toContain('currently in progress (20s elapsed)');
      if (result.status === 'PROCESSING') {
        expect(result.estimatedCompletionTime).toContain('25 seconds remaining');
        expect(result.processingTimeMs).toBe(20000);
      }
    });

    it('should handle COMPLETED status correctly', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'COMPLETED',
        prompt: 'Test prompt',
        attemptCount: 1,
        maxAttempts: 3,
        createdAt: Date.now() - 60000,
        processingTimeMs: 35000,
        imageUrl: 'https://ik.imagekit.io/fluxo/generated/image.jpg',
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('COMPLETED');
      expect(result.message).toContain('✅ Image generation completed successfully');
      expect(result.message).toContain('Processing took 35s');
      if (result.status === 'COMPLETED') {
        expect(result.imageUrl).toBe('https://ik.imagekit.io/fluxo/generated/image.jpg');
        expect(result.errorMessage).toBeUndefined();
      }
    });

    it('should handle FAILED status with retry potential', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'FAILED',
        prompt: 'Test prompt',
        attemptCount: 2,
        maxAttempts: 3,
        createdAt: Date.now() - 90000,
        processingTimeMs: 45000,
        errorMessage: 'OpenAI API rate limit exceeded',
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('FAILED');
      expect(result.message).toContain('❌ Image generation failed');
      expect(result.message).toContain('OpenAI API rate limit exceeded');
      expect(result.message).toContain('Retries may be attempted');
      if (result.status === 'FAILED' && 'errorMessage' in result) {
        expect(result.errorMessage).toBe('OpenAI API rate limit exceeded');
      }
    });

    it('should handle FAILED status with max retries reached', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'FAILED',
        prompt: 'Test prompt',
        attemptCount: 3,
        maxAttempts: 3,
        createdAt: Date.now() - 120000,
        processingTimeMs: 60000,
        errorMessage: 'ImageKit upload failed',
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('FAILED');
      expect(result.message).toContain('Maximum retry attempts reached');
      if (result.status === 'FAILED' && 'errorMessage' in result) {
        expect(result.errorMessage).toBe('ImageKit upload failed');
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle Convex query errors', async () => {
      const mockError = new Error('Convex database error');
      vi.mocked(convex.query).mockRejectedValueOnce(mockError);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('FAILED');
      expect(result.message).toContain('Error checking job status: Convex database error');
      expect(result.jobId).toBe('img_123456_abcd1234');

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ [Status Check] Error checking job status:',
        mockError
      );
    });

    it('should handle non-Error objects in catch', async () => {
      vi.mocked(convex.query).mockRejectedValueOnce('String error');

      const result = await getImageGenerationStatus.execute({
        serviceReferenceId: 'payment-789',
      });

      expect(result.status).toBe('FAILED');
      expect(result.message).toContain('Unknown error');
      expect(result.serviceReferenceId).toBe('payment-789');
    });
  });

  describe('Edge Cases', () => {
    it('should handle jobs with missing optional fields', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'PROCESSING',
        prompt: 'Test prompt',
        attemptCount: 1,
        maxAttempts: 3,
        createdAt: Date.now() - 30000,
        processingTimeMs: undefined, // explicitly undefined
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.status).toBe('PROCESSING');
      expect(result.message).toContain('(0s elapsed)');
      // This test specifically tests a response without processingTimeMs  
      if (result.status === 'PROCESSING') {
        expect(result.processingTimeMs).toBeUndefined();
      }
    });

    it('should prefer jobId over serviceReferenceId when both provided', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'COMPLETED',
        prompt: 'Test prompt',
        attemptCount: 1,
        maxAttempts: 3,
        createdAt: Date.now() - 60000,
        processingTimeMs: 35000,
        imageUrl: 'https://example.com/image.jpg',
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-456', // Different serviceReferenceId
      });

      // Should have called with jobId, not serviceReferenceId
      expect(convex.query).toHaveBeenCalledWith(
        expect.anything(),
        { jobId: 'img_123456_abcd1234' }
      );
      expect(convex.query).toHaveBeenCalledTimes(1);
    });

    it('should handle timestamps from hours ago', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'PENDING',
        prompt: 'Test prompt',
        attemptCount: 0,
        maxAttempts: 3,
        createdAt: Date.now() - 7200000, // 2 hours ago
        processingTimeMs: 0,
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.message).toContain('2 hours ago');
    });

    it('should handle timestamps from minutes ago', async () => {
      const mockJobData = {
        jobId: 'img_123456_abcd1234',
        serviceReferenceId: 'payment-123',
        status: 'PENDING',
        prompt: 'Test prompt',
        attemptCount: 0,
        maxAttempts: 3,
        createdAt: Date.now() - 300000, // 5 minutes ago
        processingTimeMs: 0,
      };

      vi.mocked(convex.query).mockResolvedValueOnce(mockJobData);

      const result = await getImageGenerationStatus.execute({
        jobId: 'img_123456_abcd1234',
      });

      expect(result.message).toContain('5 minutes ago');
    });
  });
});