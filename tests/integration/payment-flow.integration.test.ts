import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest';
import { NextRequest } from 'next/server';

// Mock all external dependencies before imports
vi.mock('../../lib/convexClient');
vi.mock('../../lib/omypaymentsClient');
vi.mock('../../lib/imageService');
vi.mock('../../lib/imagekitService');

// Import after mocking
import { handler as mcpHandler } from '../../mcp/server';
import { POST as webhookHandler } from '../../app/api/omypayments-webhook/route';
import { convex, convexPaymentStore, convexWorkflowTracker } from '../../lib/convexClient';
import { api } from '../../convex/_generated/api';
import { mockCreateInvoice } from '../../lib/omypaymentsClient';

// Helper to create MCP requests
function createMcpRequest(toolName: string, args: any) {
  const body = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: toolName,
      arguments: args,
    },
  };
  
  return new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Test Client/1.0.0',
    },
    body: JSON.stringify(body),
  });
}

// Helper to create webhook requests
function createWebhookRequest(payload: any) {
  return new NextRequest('http://localhost:3000/api/omypayments-webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

describe('Payment Flow Integration', () => {
  beforeAll(() => {
    // Ensure we're not in test mode for webhook processing
    process.env.OMYPAYMENTS_TEST_MODE = 'false';
  });

  beforeEach(async () => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete Payment Initiation Flow', () => {
    it('should handle payment initiation through MCP', async () => {
      // Setup mocks
      const serviceReferenceId = 'service_test_123';
      const invoiceId = 'inv_test_456';
      const paymentUrl = 'https://pay.example.com/inv_test_456';
      
      vi.mocked(convex).mutation.mockResolvedValue({
        id: 'workflow_123',
        serviceReferenceId,
        status: 'PAYMENT_PENDING_USER_ACTION',
      });
      
      const { mockCreateInvoice } = await import('../../lib/omypaymentsClient');
      mockCreateInvoice.mockResolvedValue({
        id: invoiceId,
        paymentPageLink: paymentUrl,
        status: 'pending'
      });

      // Make the request
      const request = createMcpRequest('initiate_payment_for_service', {
        serviceReferenceId,
        amountCents: 500,
        description: 'Test payment for image generation',
      });

      const response = await mcpHandler(request);
      
      // Verify response
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.jsonrpc).toBe('2.0');
      expect(body.id).toBe(1);
      
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('PAYMENT_PENDING_USER_ACTION');
      expect(result.omypaymentsInvoiceId).toBe(invoiceId);
      expect(result.omypaymentsPaymentLink).toBe(paymentUrl);
      expect(result.serviceReferenceId).toBe(serviceReferenceId);

      // Verify payment store was called for adding payment
      expect(vi.mocked(convexPaymentStore).addPayment).toHaveBeenCalled();
      
      // Verify Omypayments was called
      expect(mockCreateInvoice).toHaveBeenCalled();
    });

    it('should handle payment initiation errors gracefully', async () => {
      vi.mocked(convex).mutation.mockResolvedValue({
        id: 'workflow_123',
        serviceReferenceId: 'service_123',
        status: 'PAYMENT_PENDING_USER_ACTION',
      });
      
      const { mockCreateInvoice } = await import('../../lib/omypaymentsClient');
      mockCreateInvoice.mockRejectedValue(
        new Error('Payment gateway unavailable')
      );

      const request = createMcpRequest('initiate_payment_for_service', {
        serviceReferenceId: 'service_123',
        amountCents: 500,
        description: 'Test payment',
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.jsonrpc).toBe('2.0');
      expect(body.id).toBe(1);
      
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('ERROR_CREATING_INVOICE');
    });
  });

  describe('Webhook Processing Flow', () => {
    it('should process successful payment webhook', async () => {
      const serviceReferenceId = 'service_webhook_123';
      const invoiceId = 'inv_webhook_456';
      
      // Mock payment store to return existing payment
      vi.mocked(convexPaymentStore).getPaymentByInvoiceId.mockResolvedValueOnce({
        id: 'payment_123',
        serviceReferenceId,
        omypaymentsInvoiceId: invoiceId,
        status: 'PENDING_USER_PAYMENT',
        amountCents: 500,
      });

      // Mock payment status update
      vi.mocked(convexPaymentStore).updatePaymentStatus.mockResolvedValueOnce(true);

      // Mock workflow update
      vi.mocked(convexWorkflowTracker).confirmPayment.mockResolvedValueOnce(true);

      const webhookPayload = {
        id: invoiceId,
        status: 'finished',  // Omypayments uses 'finished' for successful payments
        usdAmountInCents: 500,
        productTitle: 'Test payment for image generation',
        assetId: 'USDC',
        extraData: `internalRequestId=${serviceReferenceId},receivingAddress=test_address`,
        createdAt: new Date().toISOString(),
      };

      const request = createWebhookRequest(webhookPayload);
      const response = await webhookHandler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.message).toContain('processed successfully');

      // Verify payment was updated
      expect(vi.mocked(convexPaymentStore).updatePaymentStatus).toHaveBeenCalledWith(
        serviceReferenceId,
        'PAID'
      );

      // Verify workflow was updated
      expect(vi.mocked(convexWorkflowTracker).confirmPayment).toHaveBeenCalledWith(
        serviceReferenceId
      );
    });

    it('should handle webhook for non-existent workflow', async () => {
      // Mock payment query to return null (not found)
      vi.mocked(convexPaymentStore).getPaymentByInvoiceId.mockResolvedValueOnce(null);

      const webhookPayload = {
        id: 'inv_nonexistent',
        status: 'finished',
        usdAmountInCents: 500,
        productTitle: 'Test payment',
        assetId: 'USDC',
        extraData: `internalRequestId=nonexistent_service,receivingAddress=test_address`,
        createdAt: new Date().toISOString(),
      };

      const request = createWebhookRequest(webhookPayload);
      const response = await webhookHandler(request);
      
      expect(response.status).toBe(404);
      
      const body = await response.json();
      expect(body.error).toContain('not found');
    });

    it('should skip non-fluxo webhooks in production mode', async () => {
      // In production mode, webhooks without matching payments are skipped
      const webhookPayload = {
        id: 'inv_other',
        status: 'finished',
        usdAmountInCents: 500,
        productTitle: 'Other service payment',
        assetId: 'USDC',
        extraData: 'someOtherService=true,notFluxo=true',  // Missing internalRequestId
        createdAt: new Date().toISOString(),
      };

      // Mock getPaymentByInvoiceId to return null (no existing payment)
      vi.mocked(convexPaymentStore).getPaymentByInvoiceId.mockResolvedValueOnce(null);
      
      // Mock getAllPayments for debugging output
      vi.mocked(convexPaymentStore).getAllPayments.mockResolvedValueOnce([]);

      const request = createWebhookRequest(webhookPayload);
      const response = await webhookHandler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(body.message).toBe('Webhook not for fluxo-v3, skipping');
      
      // Verify no payment updates were made
      expect(vi.mocked(convexPaymentStore).getPaymentByInvoiceId).toHaveBeenCalledWith('inv_other');
      expect(vi.mocked(convexPaymentStore).addPayment).not.toHaveBeenCalled();
      expect(vi.mocked(convexPaymentStore).updatePaymentStatus).not.toHaveBeenCalled();
    });
  });

  describe('Payment Status Retrieval Flow', () => {
    it('should retrieve payment status through MCP', async () => {
      const serviceReferenceId = 'service_status_123';
      
      // Mock payment query
      vi.mocked(convexPaymentStore).getPayment.mockResolvedValueOnce({
        id: 'payment_123',
        serviceReferenceId,
        status: 'PAID',
        omypaymentsInvoiceId: 'inv_123',
        amountCents: 500,
        createdAt: Date.now(),
      });

      const request = createMcpRequest('get_payment_status', {
        serviceReferenceId,
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      
      expect(result.status).toBe('PAID');
      expect(result.serviceReferenceId).toBe(serviceReferenceId);
    });

    it('should handle pending payment status', async () => {
      const serviceReferenceId = 'service_pending_123';
      
      // Mock payment query to return null (no payment yet)
      vi.mocked(convexPaymentStore).getPayment.mockResolvedValueOnce(null);

      const request = createMcpRequest('get_payment_status', {
        serviceReferenceId,
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      
      expect(result.status).toBe('UNKNOWN');
      expect(result.serviceReferenceId).toBe(serviceReferenceId);
    });
  });

  describe('End-to-End Payment Verification', () => {
    it('should verify payment before allowing image generation', async () => {
      const serviceReferenceId = 'service_e2e_123';
      
      // First, mock unpaid status
      vi.mocked(convexPaymentStore).getPayment.mockResolvedValueOnce(null);

      // Try to generate image without payment
      let request = createMcpRequest('generate_image_after_payment', {
        prompt: 'A beautiful sunset',
        paymentConfirmationReference: serviceReferenceId,
      });

      let response = await mcpHandler(request);
      let body = await response.json();
      let result = JSON.parse(body.result.content[0].text);
      
      expect(result.status).toBe('PAYMENT_NOT_CONFIRMED');

      // Now mock paid status
      vi.mocked(convexPaymentStore).getPayment.mockResolvedValueOnce({
        id: 'payment_123',
        serviceReferenceId,
        status: 'PAID',
        amountCents: 500,
        createdAt: Date.now(),
      });

      // Mock image job creation
      vi.mocked(convex).mutation.mockResolvedValueOnce({
        id: 'job_123',
        jobId: 'img_123_abcd',
        status: 'pending',
      });

      // Try again after payment
      request = createMcpRequest('generate_image_after_payment', {
        prompt: 'A beautiful sunset',
        paymentConfirmationReference: serviceReferenceId,
      });

      response = await mcpHandler(request);
      body = await response.json();
      result = JSON.parse(body.result.content[0].text);
      
      expect(result.status).toBe('IMAGE_GENERATION_STARTED');
      expect(result.jobId).toMatch(/^img_\d+_[a-f0-9]{8}$/);

      // Verify image job was created
      expect(vi.mocked(convex).mutation).toHaveBeenCalledWith(
        api.imageJobs.createImageJob,
        expect.objectContaining({
          serviceReferenceId,
          prompt: 'A beautiful sunset',
          maxAttempts: 3,
          jobId: expect.stringMatching(/^img_\d+_[a-f0-9]{8}$/),
        })
      );
    });
  });

  describe('Concurrent Payment Handling', () => {
    it('should handle multiple concurrent payment initiations', async () => {
      const services = ['service_1', 'service_2', 'service_3'];
      
      // Mock workflow creation
      vi.mocked(convexWorkflowTracker).startWorkflow.mockImplementation((id) => {
        return Promise.resolve({
          id: `workflow_${id}`,
          serviceReferenceId: id,
          status: 'PAYMENT_PENDING_USER_ACTION',
        });
      });

      // Mock payment creation
      let callCount = 0;
      mockCreateInvoice.mockImplementation(() => {
        const serviceId = services[callCount];
        callCount++;
        return Promise.resolve({
          id: `inv_${serviceId}`,
          paymentPageLink: `https://pay.example.com/inv_${serviceId}`,
          status: 'pending'
        });
      });

      // Create concurrent requests
      const requests = services.map(serviceId =>
        createMcpRequest('initiate_payment_for_service', {
          serviceReferenceId: serviceId,
          amountCents: 500,
          description: `Payment for ${serviceId}`,
        })
      );

      // Execute concurrently
      const responses = await Promise.all(
        requests.map(req => mcpHandler(req))
      );

      // Verify all succeeded
      responses.forEach(async (response, index) => {
        expect(response.status).toBe(200);
        
        const body = await response.json();
        const result = JSON.parse(body.result.content[0].text);
        
        expect(result.serviceReferenceId).toBe(services[index]);
        expect(result.omypaymentsInvoiceId).toBe(`inv_${services[index]}`);
      });

      // Verify correct number of calls
      expect(mockCreateInvoice).toHaveBeenCalledTimes(3);
    });
  });

  describe('Payment Error Recovery', () => {
    it('should handle payment gateway timeout gracefully', async () => {
      vi.mocked(convexWorkflowTracker).startWorkflow.mockResolvedValue({
        id: 'workflow_123',
        serviceReferenceId: 'service_timeout',
        status: 'PAYMENT_PENDING_USER_ACTION',
      });
      
      // Mock timeout
      mockCreateInvoice.mockImplementation(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), 100)
        )
      );

      const request = createMcpRequest('initiate_payment_for_service', {
        serviceReferenceId: 'service_timeout',
        amountCents: 500,
        description: 'Test payment',
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('ERROR_CREATING_INVOICE');

      // Payment gateway error is expected in this test
    });

    it('should handle invalid webhook data gracefully', async () => {
      const invalidPayloads = [
        {}, // Missing required fields
        { invoiceId: 'inv_123' }, // Missing status
        { status: 'paid' }, // Missing invoiceId
        { invoiceId: 'inv_123', status: 'invalid_status' }, // Invalid status
      ];

      for (const payload of invalidPayloads) {
        const request = createWebhookRequest(payload);
        const response = await webhookHandler(request);
        
        expect(response.status).toBe(200);
        
        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.message).toContain('skipping');
      }
    });
  });
});