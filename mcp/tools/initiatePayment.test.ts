import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleInitiatePayment, InitiatePaymentInputSchema } from './initiatePayment';
import { convexPaymentStore, convexWorkflowTracker } from '../../lib/convexClient';

// Create mock functions
const mockCreateInvoice = vi.fn();

// Mock dependencies
vi.mock('../../lib/omypaymentsClient', () => ({
  OmypaymentsClient: vi.fn().mockImplementation(() => ({
    createInvoice: mockCreateInvoice,
  })),
  DEFAULT_ASSET_ID: '29d3c7e6-e84f-43b1-99c5-c302ce2efe48',
}));

vi.mock('../../lib/convexClient', () => ({
  convexClient: {
    mutation: vi.fn().mockResolvedValue('mock_payment_id'),
  },
  convexPaymentStore: {
    addPayment: vi.fn().mockResolvedValue(true),
  },
  convexWorkflowTracker: {
    startWorkflow: vi.fn().mockResolvedValue(true),
    updateWorkflowPayment: vi.fn().mockResolvedValue(true),
  },
}));

describe('initiatePayment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset mock to default successful response matching Omypayments API v2.0
    mockCreateInvoice.mockResolvedValue({
      id: 'mock_tx_123',
      paymentPageLink: 'https://pp.omypayments.com/?id=mock_tx_123',
      status: 'pending',
      usdAmount: '5.00',
      productTitle: 'Test payment for image generation',
      extraData: 'internalRequestId=test_service_123,receivingAddress=',
      cryptoAmount: null,
      crypto: null,
      network: null,
      address: null,
      expiredAt: '2025-01-01 00:00:00'
    });
  });

  describe('Input Schema Validation', () => {
    it('should validate correct input', () => {
      const validInput = {
        serviceReferenceId: 'test_service_123',
        amountCents: 500,
        description: 'Test payment for image generation',
      };

      const result = InitiatePaymentInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should reject empty serviceReferenceId', () => {
      const invalidInput = {
        serviceReferenceId: '',
        amountCents: 500,
        description: 'Test payment',
      };

      const result = InitiatePaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Service reference ID cannot be empty');
      }
    });

    it('should reject negative amountCents', () => {
      const invalidInput = {
        serviceReferenceId: 'test_123',
        amountCents: -100,
        description: 'Test payment',
      };

      const result = InitiatePaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('greater than');
      }
    });

    it('should reject zero amountCents', () => {
      const invalidInput = {
        serviceReferenceId: 'test_123',
        amountCents: 0,
        description: 'Test payment',
      };

      const result = InitiatePaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject empty description', () => {
      const invalidInput = {
        serviceReferenceId: 'test_123',
        amountCents: 500,
        description: '',
      };

      const result = InitiatePaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });

    it('should reject missing fields', () => {
      const invalidInput = {
        serviceReferenceId: 'test_123',
        // missing amountCents and description
      };

      const result = InitiatePaymentInputSchema.safeParse(invalidInput);
      expect(result.success).toBe(false);
    });
  });

  describe('Payment Initiation Logic', () => {
    it('should successfully initiate payment', async () => {
      const input = {
        serviceReferenceId: 'test_service_123',
        amountCents: 500,
        description: 'Test payment for image generation',
      };

      const result = await handleInitiatePayment(input);

      expect(result).toEqual({
        omypaymentsPaymentLink: 'https://pp.omypayments.com/?id=mock_tx_123',
        status: 'PAYMENT_PENDING_USER_ACTION',
        serviceReferenceId: 'test_service_123',
        omypaymentsInvoiceId: 'mock_tx_123',
      });

      // Verify OmypaymentsClient was called correctly
      expect(mockCreateInvoice).toHaveBeenCalledWith({
        usdAmountInCents: 500,
        productTitle: 'Test payment for image generation',
        extraData: expect.stringContaining('internalRequestId=test_service_123'),
        assetId: '29d3c7e6-e84f-43b1-99c5-c302ce2efe48',
      });

      // Verify Convex payment store was called
      expect(convexPaymentStore.addPayment).toHaveBeenCalledWith({
        serviceReferenceId: 'test_service_123',
        omypaymentsInvoiceId: 'mock_tx_123',
        amountCents: 500,
        status: 'PENDING_USER_PAYMENT',
        description: 'Test payment for image generation',
      });
    });

    it('should handle OmypaymentsClient errors', async () => {
      // Mock an error
      mockCreateInvoice.mockRejectedValueOnce(
        new Error('Omypayments API error')
      );

      const input = {
        serviceReferenceId: 'test_service_123',
        amountCents: 500,
        description: 'Test payment',
      };

      const result = await handleInitiatePayment(input);

      expect(result).toMatchObject({
        omypaymentsPaymentLink: '',
        status: 'ERROR_CREATING_INVOICE',
        serviceReferenceId: 'test_service_123',
        omypaymentsInvoiceId: expect.stringMatching(/^error_\d+$/),
      });

      // Verify no Convex mutations were called on error
      expect(convexPaymentStore.addPayment).not.toHaveBeenCalled();
      expect(convexWorkflowTracker.startWorkflow).not.toHaveBeenCalled();
    });

    it('should handle connectionId when provided', async () => {
      const input = {
        serviceReferenceId: 'test_service_123',
        amountCents: 500,
        description: 'Test payment',
      };
      const connectionId = 'conn_123';

      const result = await handleInitiatePayment(input, connectionId);

      expect(result.status).toBe('PAYMENT_PENDING_USER_ACTION');

      // Verify workflow was started with connectionId
      expect(convexWorkflowTracker.startWorkflow).toHaveBeenCalledWith(
        'test_service_123',
        connectionId,
        500,
        'Test payment'
      );
      
      expect(convexWorkflowTracker.updateWorkflowPayment).toHaveBeenCalledWith(
        'test_service_123',
        'mock_tx_123',
        'https://pp.omypayments.com/?id=mock_tx_123'
      );
    });

    it('should handle large amounts correctly', async () => {
      const input = {
        serviceReferenceId: 'test_service_123',
        amountCents: 999999, // $9,999.99
        description: 'Expensive service',
      };

      const result = await handleInitiatePayment(input);

      expect(result.status).toBe('PAYMENT_PENDING_USER_ACTION');
      
      expect(mockCreateInvoice).toHaveBeenCalledWith(
        expect.objectContaining({
          usdAmountInCents: 999999,
        })
      );
    });

    it('should handle special characters in description', async () => {
      const input = {
        serviceReferenceId: 'test_service_123',
        amountCents: 500,
        description: 'Test & Demo: Payment for "Special" Service!',
      };

      const result = await handleInitiatePayment(input);

      expect(result.status).toBe('PAYMENT_PENDING_USER_ACTION');
      
      expect(mockCreateInvoice).toHaveBeenCalledWith(
        expect.objectContaining({
          productTitle: 'Test & Demo: Payment for "Special" Service!',
        })
      );
    });
  });
});