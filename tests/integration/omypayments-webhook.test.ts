import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '../../app/api/omypayments-webhook/route';
import { convexPaymentStore, convexWorkflowTracker } from '../../lib/convexClient';

// Mock the convex client
vi.mock('../../lib/convexClient', () => ({
  convexPaymentStore: {
    getPaymentByInvoiceId: vi.fn(),
    updatePaymentStatus: vi.fn(),
    addPayment: vi.fn(),
  },
  convexWorkflowTracker: {
    confirmPayment: vi.fn(),
    checkWorkflowExists: vi.fn(),
    registerConnection: vi.fn(),
    startWorkflow: vi.fn(),
    updateWorkflowPayment: vi.fn(),
  },
  convex: {
    query: vi.fn(),
  }
}));

describe('Omypayments Webhook Handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Set production mode by default
    process.env.OMYPAYMENTS_TEST_MODE = 'false';
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Production Mode', () => {
    it('should handle finished payment with proper extraData', async () => {
      const mockPayment = {
        serviceReferenceId: 'service-123',
        omypaymentsInvoiceId: 'invoice-123',
        amountCents: 500,
        status: 'PENDING_USER_PAYMENT',
      };

      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(mockPayment);
      vi.mocked(convexPaymentStore.updatePaymentStatus).mockResolvedValue(true);
      vi.mocked(convexWorkflowTracker.confirmPayment).mockResolvedValue(true);

      const webhookPayload = {
        id: 'invoice-123',
        status: 'finished',
        extraData: 'internalRequestId=service-123,receivingAddress=0x123',
        usdAmountInCents: 500,
        productTitle: 'Test Product',
        assetId: 'asset-123',
        createdAt: '2025-01-17T12:00:00Z',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.serviceReferenceId).toBe('service-123');
      expect(responseData.newStatus).toBe('PAID');

      expect(convexPaymentStore.updatePaymentStatus).toHaveBeenCalledWith('service-123', 'PAID');
      expect(convexWorkflowTracker.confirmPayment).toHaveBeenCalledWith('service-123');
    });

    it('should handle payment with missing extraData by looking up invoice ID', async () => {
      const mockPayment = {
        serviceReferenceId: 'service-456',
        omypaymentsInvoiceId: 'invoice-456',
        amountCents: 1000,
        status: 'PENDING_USER_PAYMENT',
      };

      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(mockPayment);
      vi.mocked(convexPaymentStore.updatePaymentStatus).mockResolvedValue(true);
      vi.mocked(convexWorkflowTracker.confirmPayment).mockResolvedValue(true);

      const webhookPayload = {
        id: 'invoice-456',
        status: 'finished',
        extraData: '', // Empty extraData
        usdAmountInCents: 1000,
        productTitle: 'Test Product',
        assetId: 'asset-123',
        createdAt: '2025-01-17T12:00:00Z',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.serviceReferenceId).toBe('service-456');
      expect(responseData.newStatus).toBe('PAID');

      // Should have looked up payment by invoice ID
      expect(convexPaymentStore.getPaymentByInvoiceId).toHaveBeenCalledWith('invoice-456');
      expect(convexPaymentStore.updatePaymentStatus).toHaveBeenCalledWith('service-456', 'PAID');
    });

    it('should handle rejected payment status', async () => {
      const mockPayment = {
        serviceReferenceId: 'service-789',
        omypaymentsInvoiceId: 'invoice-789',
        amountCents: 750,
        status: 'PENDING_USER_PAYMENT',
      };

      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(mockPayment);
      vi.mocked(convexPaymentStore.updatePaymentStatus).mockResolvedValue(true);

      const webhookPayload = {
        id: 'invoice-789',
        status: 'rejected',
        extraData: 'internalRequestId=service-789,receivingAddress=0x123',
        usdAmountInCents: 750,
        productTitle: 'Test Product',
        assetId: 'asset-123',
        createdAt: '2025-01-17T12:00:00Z',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.newStatus).toBe('FAILED');

      expect(convexPaymentStore.updatePaymentStatus).toHaveBeenCalledWith('service-789', 'FAILED');
      // Should not confirm payment for failed status
      expect(convexWorkflowTracker.confirmPayment).not.toHaveBeenCalled();
    });

    it('should handle unknown payment status as pending', async () => {
      const mockPayment = {
        serviceReferenceId: 'service-999',
        omypaymentsInvoiceId: 'invoice-999',
        amountCents: 2000,
        status: 'PENDING_USER_PAYMENT',
      };

      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(mockPayment);
      vi.mocked(convexPaymentStore.updatePaymentStatus).mockResolvedValue(true);

      const webhookPayload = {
        id: 'invoice-999',
        status: 'processing', // Unknown status
        extraData: 'internalRequestId=service-999,receivingAddress=0x123',
        usdAmountInCents: 2000,
        productTitle: 'Test Product',
        assetId: 'asset-123',
        createdAt: '2025-01-17T12:00:00Z',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.newStatus).toBe('PENDING_USER_PAYMENT');

      expect(convexPaymentStore.updatePaymentStatus).toHaveBeenCalledWith('service-999', 'PENDING_USER_PAYMENT');
    });

    it('should skip webhook for non-fluxo payments', async () => {
      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(null);

      const webhookPayload = {
        id: 'external-invoice-123',
        status: 'finished',
        extraData: 'someOtherData=value', // No internalRequestId
        usdAmountInCents: 1500,
        productTitle: 'External Product',
        assetId: 'asset-123',
        createdAt: '2025-01-17T12:00:00Z',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.message).toBe('Webhook not for fluxo-v3, skipping');

      // Should not update any payment
      expect(convexPaymentStore.updatePaymentStatus).not.toHaveBeenCalled();
    });
  });

  describe('Test Mode', () => {
    beforeEach(() => {
      process.env.OMYPAYMENTS_TEST_MODE = 'true';
    });

    it('should handle test payment webhook', async () => {
      const mockPayment = {
        serviceReferenceId: 'test-service-123',
        omypaymentsInvoiceId: 'test-invoice-123',
        amountCents: 500,
        status: 'PENDING_USER_PAYMENT',
      };

      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(mockPayment);
      vi.mocked(convexPaymentStore.updatePaymentStatus).mockResolvedValue(true);
      vi.mocked(convexWorkflowTracker.confirmPayment).mockResolvedValue(true);

      const webhookPayload = {
        invoiceId: 'test-invoice-123',
        status: 'finished',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.success).toBe(true);
      expect(responseData.serviceReferenceId).toBe('test-service-123');
      expect(responseData.newStatus).toBe('PAID');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid JSON payload', async () => {
      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: 'invalid json',
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toBe('Invalid JSON in request body');
    });

    it('should handle payment record not found', async () => {
      vi.mocked(convexPaymentStore.getPaymentByInvoiceId).mockResolvedValue(null);

      const webhookPayload = {
        id: 'non-existent-invoice',
        status: 'finished',
        extraData: 'internalRequestId=service-404,receivingAddress=0x123',
      };

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        body: JSON.stringify(webhookPayload),
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe('Payment record not found');
    });
  });
});