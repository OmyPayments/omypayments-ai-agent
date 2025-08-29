import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handleGetPaymentStatus, GetPaymentStatusInputSchema } from './getPaymentStatus';
import { convexPaymentStore } from '../../lib/convexClient';

// Mock convexClient
vi.mock('../../lib/convexClient', () => ({
  convexPaymentStore: {
    getPayment: vi.fn(),
  },
}));

describe('getPaymentStatus', () => {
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
    it('should validate correct input', () => {
      const validInput = {
        serviceReferenceId: 'test-service-123',
      };

      const result = GetPaymentStatusInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should reject missing serviceReferenceId', () => {
      const invalidInput = {};

      const result = GetPaymentStatusInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject non-string serviceReferenceId', () => {
      const invalidInput = {
        serviceReferenceId: 123,
      };

      const result = GetPaymentStatusInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });
  });

  describe('Payment Status Retrieval', () => {
    it('should return PENDING_USER_PAYMENT status', async () => {
      const mockPaymentRecord = {
        _id: 'payment_id_123' as any,
        _creationTime: Date.now(),
        serviceReferenceId: 'test-service-123',
        status: 'PENDING_USER_PAYMENT' as const,
        amountCents: 500,
        description: 'Test payment',
        omypaymentsInvoiceId: 'inv-123',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(convexPaymentStore.getPayment).mockResolvedValueOnce(mockPaymentRecord);

      const result = await handleGetPaymentStatus({
        serviceReferenceId: 'test-service-123',
      });

      expect(result).toEqual({
        status: 'PENDING_USER_PAYMENT',
        serviceReferenceId: 'test-service-123',
      });

      expect(convexPaymentStore.getPayment).toHaveBeenCalledWith('test-service-123');
      expect(consoleLogSpy).toHaveBeenCalledWith(
        '💳 [Convex] Checking payment status for service: test-service-123'
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        '💳 [Convex] Payment status found: PENDING_USER_PAYMENT for serviceReferenceId: test-service-123'
      );
    });

    it('should return PAID status', async () => {
      const mockPaymentRecord = {
        _id: 'payment_id_456' as any,
        _creationTime: Date.now(),
        serviceReferenceId: 'test-service-456',
        status: 'PAID' as const,
        amountCents: 1000,
        description: 'Test payment',
        omypaymentsInvoiceId: 'inv-456',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(convexPaymentStore.getPayment).mockResolvedValueOnce(mockPaymentRecord);

      const result = await handleGetPaymentStatus({
        serviceReferenceId: 'test-service-456',
      });

      expect(result).toEqual({
        status: 'PAID',
        serviceReferenceId: 'test-service-456',
      });
    });

    it('should return FAILED status', async () => {
      const mockPaymentRecord = {
        _id: 'payment_id_789' as any,
        _creationTime: Date.now(),
        serviceReferenceId: 'test-service-789',
        status: 'FAILED' as const,
        amountCents: 750,
        description: 'Test payment',
        omypaymentsInvoiceId: 'inv-789',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(convexPaymentStore.getPayment).mockResolvedValueOnce(mockPaymentRecord);

      const result = await handleGetPaymentStatus({
        serviceReferenceId: 'test-service-789',
      });

      expect(result).toEqual({
        status: 'FAILED',
        serviceReferenceId: 'test-service-789',
      });
    });

    it('should return UNKNOWN status when payment record not found', async () => {
      vi.mocked(convexPaymentStore.getPayment).mockResolvedValueOnce(null);

      const result = await handleGetPaymentStatus({
        serviceReferenceId: 'non-existent-service',
      });

      expect(result).toEqual({
        status: 'UNKNOWN',
        serviceReferenceId: 'non-existent-service',
      });

      expect(consoleLogSpy).toHaveBeenCalledWith(
        '💳 [Convex] No payment record found for service: non-existent-service'
      );
    });

    it('should return UNKNOWN status when Convex throws an error', async () => {
      const mockError = new Error('Convex database error');
      vi.mocked(convexPaymentStore.getPayment).mockRejectedValueOnce(mockError);

      const result = await handleGetPaymentStatus({
        serviceReferenceId: 'error-service',
      });

      expect(result).toEqual({
        status: 'UNKNOWN',
        serviceReferenceId: 'error-service',
      });

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '💳 [Convex] Error checking payment status for error-service:',
        mockError
      );
    });

    it('should handle undefined payment record gracefully', async () => {
      vi.mocked(convexPaymentStore.getPayment).mockResolvedValueOnce(undefined as any);

      const result = await handleGetPaymentStatus({
        serviceReferenceId: 'undefined-service',
      });

      expect(result).toEqual({
        status: 'UNKNOWN',
        serviceReferenceId: 'undefined-service',
      });
    });

    it('should handle various serviceReferenceId formats', async () => {
      const testCases = [
        'simple-id',
        'complex_id_with_underscores',
        'id-with-numbers-123',
        'UPPERCASE-ID',
        'id.with.dots',
        'id@with@special#chars',
        'very-long-service-reference-id-that-exceeds-normal-length-expectations',
      ];

      for (const id of testCases) {
        vi.mocked(convexPaymentStore.getPayment).mockResolvedValueOnce({
          _id: `payment_id_${id}` as any,
          _creationTime: Date.now(),
          serviceReferenceId: id,
          status: 'PAID' as const,
          amountCents: 500,
          description: 'Test',
          omypaymentsInvoiceId: 'inv-test',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });

        const result = await handleGetPaymentStatus({
          serviceReferenceId: id,
        });

        expect(result.serviceReferenceId).toBe(id);
        expect(result.status).toBe('PAID');
      }
    });
  });
});