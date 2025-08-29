import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { manualProcessJobs, manualProcessJobsInputSchema } from './manualProcessJobs';
import { getBaseUrl } from '../../lib/utils';

// Mock dependencies
vi.mock('../../lib/utils');

describe('manualProcessJobs', () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let originalFetch: typeof global.fetch;
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    // Set up default mocks
    vi.mocked(getBaseUrl).mockReturnValue('http://localhost:3000');
    
    // Save original fetch and create mock
    originalFetch = global.fetch;
    mockFetch = vi.fn();
    global.fetch = mockFetch;
    
    // Spy on console methods
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    global.fetch = originalFetch;
  });

  describe('Input Schema Validation', () => {
    it('should validate input with force=true', () => {
      const validInput = {
        force: true,
      };

      const result = manualProcessJobsInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.force).toBe(true);
      }
    });

    it('should validate input with force=false', () => {
      const validInput = {
        force: false,
      };

      const result = manualProcessJobsInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.force).toBe(false);
      }
    });

    it('should validate empty input and default to force=false', () => {
      const validInput = {};

      const result = manualProcessJobsInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.force).toBe(false);
      }
    });

    it('should reject non-boolean force values', () => {
      const invalidInput = {
        force: 'true',
      };

      const result = manualProcessJobsInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });
  });

  describe('Queue Status Check', () => {
    it('should check queue status before processing', async () => {
      const mockStatusResponse = {
        queueStats: {
          pending: 5,
          processing: 2,
          completed: 10,
          failed: 1,
        },
      };

      const mockProcessingResponse = {
        processedJobs: 5,
        failedJobs: 0,
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockStatusResponse,
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockProcessingResponse,
        } as Response);

      const result = await manualProcessJobs.execute({ force: false });

      expect(mockFetch).toHaveBeenCalledTimes(2);
      
      // First call should be GET for status
      expect(mockFetch).toHaveBeenNthCalledWith(1, 
        'http://localhost:3000/api/process-image-jobs',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'X-Trigger-Source': 'manual-processing',
          }),
        })
      );

      expect(result.success).toBe(true);
      expect(result.processedJobs).toBe(5);
      expect(result.queueStatus).toEqual(mockStatusResponse.queueStats);
    });

    it('should skip processing when no pending jobs and force=false', async () => {
      const mockStatusResponse = {
        queueStats: {
          pending: 0,
          processing: 0,
          completed: 10,
          failed: 0,
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockStatusResponse,
      } as Response);

      const result = await manualProcessJobs.execute({ force: false });

      // Should only make one call (status check)
      expect(mockFetch).toHaveBeenCalledTimes(1);
      
      expect(result.success).toBe(true);
      expect(result.message).toContain('No pending jobs to process');
      expect(result.processedJobs).toBe(0);
      expect(result.failedJobs).toBe(0);
    });

    it('should proceed with processing when force=true even with no pending jobs', async () => {
      const mockStatusResponse = {
        queueStats: {
          pending: 0,
          processing: 0,
          completed: 10,
          failed: 0,
        },
      };

      const mockProcessingResponse = {
        processedJobs: 0,
        failedJobs: 0,
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockStatusResponse,
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockProcessingResponse,
        } as Response);

      const result = await manualProcessJobs.execute({ force: true });

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result.success).toBe(true);
      expect(result.message).toContain('Manual processing completed');
    });

    it('should handle failed status check gracefully', async () => {
      const mockProcessingResponse = {
        processedJobs: 3,
        failedJobs: 0,
      };

      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockProcessingResponse,
        } as Response);

      const result = await manualProcessJobs.execute({ force: true });

      expect(result.success).toBe(true);
      expect(result.processedJobs).toBe(3);
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Could not get queue status: 500')
      );
    });
  });

  describe('Job Processing', () => {
    beforeEach(() => {
      // Default to successful status check
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ queueStats: { pending: 5, processing: 0, completed: 0, failed: 0 } }),
      } as Response);
    });

    it('should successfully process jobs', async () => {
      const mockProcessingResponse = {
        processedJobs: 5,
        failedJobs: 0,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockProcessingResponse,
      } as Response);

      const result = await manualProcessJobs.execute({ force: false });

      expect(result).toEqual({
        success: true,
        message: 'Manual processing completed. Processed 5 jobs, 0 failed.',
        processedJobs: 5,
        failedJobs: 0,
        queueStatus: {
          pending: 5,
          processing: 0,
          completed: 0,
          failed: 0,
        },
      });

      // Check POST request headers
      expect(mockFetch).toHaveBeenNthCalledWith(2,
        'http://localhost:3000/api/process-image-jobs',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'User-Agent': 'FluxoV3-Manual-Trigger',
            'X-Trigger-Source': 'manual-processing',
            'X-Manual-Force': 'false',
          }),
        })
      );
    });

    it('should handle partial job failures', async () => {
      const mockProcessingResponse = {
        processedJobs: 3,
        failedJobs: 2,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockProcessingResponse,
      } as Response);

      const result = await manualProcessJobs.execute({ force: false });

      expect(result.success).toBe(true);
      expect(result.message).toContain('Processed 3 jobs, 2 failed');
      expect(result.processedJobs).toBe(3);
      expect(result.failedJobs).toBe(2);
    });

    it('should handle processing endpoint failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        text: async () => 'Processing service is down',
      } as Response);

      const result = await manualProcessJobs.execute({ force: false });

      expect(result.success).toBe(false);
      expect(result.message).toContain('Manual processing failed: 503 Service Unavailable');
      expect(result.message).toContain('Processing service is down');
      expect(result.processedJobs).toBe(0);
      expect(result.failedJobs).toBe(0);
    });

    it('should use dynamic base URL', async () => {
      vi.mocked(getBaseUrl).mockReturnValue('https://production.com');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ processedJobs: 1, failedJobs: 0 }),
      } as Response);

      await manualProcessJobs.execute({ force: false });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://production.com/api/process-image-jobs',
        expect.any(Object)
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle fetch timeout errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('The operation was aborted due to timeout'));

      const result = await manualProcessJobs.execute({ force: true });

      expect(result.success).toBe(false);
      expect(result.message).toContain('The operation was aborted due to timeout');
      expect(result.processedJobs).toBe(0);
      expect(result.failedJobs).toBe(0);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '❌ [Manual] Error during manual job processing:',
        expect.any(Error)
      );
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await manualProcessJobs.execute({ force: false });

      expect(result.success).toBe(false);
      expect(result.message).toContain('Network error');
    });

    it('should handle non-Error objects in catch', async () => {
      mockFetch.mockRejectedValueOnce('String error');

      const result = await manualProcessJobs.execute({ force: false });

      expect(result.success).toBe(false);
      expect(result.message).toContain('Unknown error');
    });

    it('should handle response.text() failure gracefully', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ queueStats: { pending: 1, processing: 0, completed: 0, failed: 0 } }),
        } as Response)
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          text: async () => { throw new Error('Text parsing failed'); },
        } as unknown as Response);

      const result = await manualProcessJobs.execute({ force: false });

      expect(result.success).toBe(false);
      expect(result.message).toContain('500 Internal Server Error');
      expect(result.message).toContain('Unknown error');
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing queueStats in status response', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({}), // No queueStats
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ processedJobs: 1, failedJobs: 0 }),
        } as Response);

      const result = await manualProcessJobs.execute({ force: true });

      expect(result.success).toBe(true);
      expect(result.queueStatus).toEqual({
        pending: 0,
        processing: 0,
        completed: 0,
        failed: 0,
      });
    });

    it('should handle missing processedJobs in response', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ queueStats: { pending: 1, processing: 0, completed: 0, failed: 0 } }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ failedJobs: 0 }), // Missing processedJobs
        } as Response);

      const result = await manualProcessJobs.execute({ force: false });

      expect(result.success).toBe(true);
      expect(result.processedJobs).toBe(0);
      expect(result.failedJobs).toBe(0);
    });

    it('should set correct X-Manual-Force header based on force parameter', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ queueStats: { pending: 1, processing: 0, completed: 0, failed: 0 } }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ processedJobs: 1, failedJobs: 0 }),
        } as Response);

      await manualProcessJobs.execute({ force: true });

      expect(mockFetch).toHaveBeenNthCalledWith(2,
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Manual-Force': 'true',
          }),
        })
      );
    });
  });
});