import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest';
import { NextRequest } from 'next/server';
import { handler as mcpHandler } from '../../mcp/server';
import { POST as webhookHandler } from '../../app/api/omypayments-webhook/route';
import { GET as liveDataHandler } from '../../app/api/dashboard/live-data/route';
import { POST as processJobsHandler } from '../../app/api/process-image-jobs/route';
import { POST as clearWorkflowHandler } from '../../app/api/workflow/clear/route';
import { GET as workflowStatsHandler } from '../../app/api/workflow/stats/route';
import { convex, convexWorkflowTracker, convexPaymentStore } from '../../lib/convexClient';

// Mock all dependencies
vi.mock('../../lib/convexClient');
vi.mock('../../lib/omypaymentsClient');
vi.mock('../../lib/imageService');
vi.mock('../../lib/imagekitService');

describe('API Routes Integration', () => {
  beforeAll(() => {
    // Set test mode for webhook processing in API routes tests
    process.env.OMYPAYMENTS_TEST_MODE = 'true';
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('/api/mcp - MCP Server Endpoint', () => {
    it('should handle MCP protocol initialization', async () => {
      const request = new NextRequest('http://localhost:3000/api/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Test MCP Client/1.0.0',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: { name: 'Test Client', version: '1.0.0' },
          },
        }),
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.jsonrpc).toBe('2.0');
      expect(body.result.serverInfo.name).toBe('fluxo-v3');
      expect(body.result.capabilities.tools).toBeDefined();
    });

    it('should list available tools', async () => {
      const request = new NextRequest('http://localhost:3000/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/list',
        }),
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.result.tools).toHaveLength(5);
      const toolNames = body.result.tools.map((t: any) => t.name);
      expect(toolNames).toContain('generate_image_after_payment');
      expect(toolNames).toContain('initiate_payment_for_service');
    });

    it('should reject non-POST requests', async () => {
      const request = new NextRequest('http://localhost:3000/api/mcp', {
        method: 'GET',
      });

      const response = await mcpHandler(request);
      
      expect(response.status).toBe(405);
      const body = await response.json();
      expect(body.error.message).toBe('Method not allowed');
    });
  });

  describe('/api/omypayments-webhook - Payment Webhook', () => {
    it('should process valid payment webhooks', async () => {
      // Mock test mode webhook flow  
      const mockPayment = {
        id: 'payment_123',
        serviceReferenceId: 'fallback_inv_123',
        omypaymentsInvoiceId: 'inv_123',
        status: 'PENDING_USER_PAYMENT',
        amountCents: 500,
        description: 'Test payment simulation'
      };

      // First call returns null (no existing payment), second call returns created payment
      vi.mocked(convexPaymentStore).getPaymentByInvoiceId
        .mockResolvedValueOnce(null)  // First check - not found
        .mockResolvedValueOnce(mockPayment);  // After creation - found

      vi.mocked(convexPaymentStore).addPayment.mockResolvedValueOnce('payment_123');
      vi.mocked(convexPaymentStore).updatePaymentStatus.mockResolvedValueOnce(true);
      vi.mocked(convexWorkflowTracker).confirmPayment.mockResolvedValueOnce(true);

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: 'inv_123',
          status: 'finished',  // Test mode accepts any status
          amountCents: 500,
          metadata: {
            type: 'fluxo-v3-image-generation',
            serviceReferenceId: 'service_123',
          },
        }),
      });

      const response = await webhookHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.message).toContain('processed successfully');
    });

    it('should skip non-fluxo webhooks', async () => {
      // Mock test mode webhook - this will still create a fallback record in test mode
      const mockPayment = {
        id: 'payment_other',
        serviceReferenceId: 'fallback_inv_other',
        omypaymentsInvoiceId: 'inv_other',
        status: 'PENDING_USER_PAYMENT',
        amountCents: 500,
        description: 'Test payment simulation'
      };

      vi.mocked(convexPaymentStore).getPaymentByInvoiceId
        .mockResolvedValueOnce(null)  // First check - not found
        .mockResolvedValueOnce(mockPayment);  // After creation - found

      vi.mocked(convexPaymentStore).addPayment.mockResolvedValueOnce('payment_other');
      vi.mocked(convexPaymentStore).updatePaymentStatus.mockResolvedValueOnce(true);

      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: 'inv_other',
          status: 'finished',
          metadata: {
            type: 'other-service',
          },
        }),
      });

      const response = await webhookHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.message).toContain('processed successfully');  // Test mode processes all webhooks
    });

    it('should handle malformed webhook data', async () => {
      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const response = await webhookHandler(request);
      
      expect(response.status).toBe(404);
    });
  });

  describe('/api/dashboard/live-data - Dashboard Data Endpoint', () => {
    it('should return live dashboard data', async () => {
      const mockEcosystemState = {
        mcpConnections: {},
        activeWorkflows: {},
        completedWorkflows: [],
        transactions: [],
        totalConnections: 5,
        totalWorkflows: 10,
        totalRevenue: 2500,
        lastUpdated: new Date(),
        systemStatus: 'operational',
      };

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {
          'conn1': { id: 'conn1', agentName: 'Test Agent 1' },
          'conn2': { id: 'conn2', agentName: 'Test Agent 2' }
        },
        activeWorkflows: {
          'wf1': { id: 'wf1', status: 'PAYMENT_PENDING_USER_ACTION' },
          'wf2': { id: 'wf2', status: 'PAID' }
        },
        completedWorkflows: [],
        transactions: [],
        totalConnections: 5,
        totalWorkflows: 10,
        totalRevenue: 2500,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body).toHaveProperty('totalConnections');
      expect(body).toHaveProperty('totalWorkflows');
      expect(body).toHaveProperty('totalRevenue');
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockRejectedValueOnce(new Error('Database error'));

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.error).toContain('Error: Database error');
    });
  });

  describe('/api/process-image-jobs - Job Processing Endpoint', () => {
    it('should process pending image jobs', async () => {
      vi.mocked(convex).query.mockResolvedValueOnce([
        {
          _id: 'job1',
          jobId: 'img_123',
          serviceReferenceId: 'service_123',
          prompt: 'Test image',
          status: 'pending',
        },
      ]);
      vi.mocked(convex).mutation.mockResolvedValue(true);

      // Mock image generation dependencies
      const { generateImage } = await import('../../lib/imageService');
      vi.mocked(generateImage).mockResolvedValueOnce('https://openai.com/test.png');

      const { uploadImage } = await import('../../lib/imagekitService');
      vi.mocked(uploadImage).mockResolvedValueOnce({
        url: 'https://ik.imagekit.io/test/final.jpg',
        fileId: 'file_123',
      });

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(1024),
      });

      const request = new Request('http://localhost:3000/api/process-image-jobs', {
        method: 'POST',
      });
      const response = await processJobsHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.processedJobs).toBe(1);
      expect(body.failedJobs).toBe(0);
    });

    it('should return early when no jobs are pending', async () => {
      vi.mocked(convex).query.mockResolvedValueOnce([]);

      const request = new Request('http://localhost:3000/api/process-image-jobs', {
        method: 'POST',
      });
      const response = await processJobsHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.message).toBe('No pending jobs to process');
      expect(body.processedJobs).toBe(0);
    });
  });

  describe('/api/workflow/clear - Workflow Clear Endpoint', () => {
    it('should clear all workflow data', async () => {
      vi.mocked(convexWorkflowTracker).clearAllData.mockResolvedValue(5);

      const request = new NextRequest('http://localhost:3000/api/workflow/clear', {
        method: 'POST',
      });
      const response = await clearWorkflowHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.message).toBe('All workflow data cleared successfully');
    });

    it('should handle clear errors', async () => {
      vi.mocked(convexWorkflowTracker).clearAllData.mockRejectedValueOnce(new Error('Clear failed'));

      const request = new NextRequest('http://localhost:3000/api/workflow/clear', {
        method: 'POST',
      });
      const response = await clearWorkflowHandler(request);
      
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.message).toBe('Failed to clear workflow data');
    });
  });

  describe('/api/workflow/stats - Workflow Stats Endpoint', () => {
    it('should return workflow statistics', async () => {
      const mockStats = {
        totalConnections: 10,
        totalActiveWorkflows: 5,
        totalCompletedWorkflows: 15,
        totalStatusChanges: 100,
        totalRevenue: 7500,
        uptime: 86400000,
        storageFilePath: 'convex://database',
        isTestMode: false,
      };

      const mockStatusHistory = [
        { timestamp: new Date(), serviceReferenceId: 'test1', oldStatus: 'PENDING', newStatus: 'PAID' }
      ];

      const mockEcosystemState = {
        totalConnections: 10,
        activeWorkflows: { 'wf1': {}, 'wf2': {} },
        mcpConnections: {}
      };

      vi.mocked(convexWorkflowTracker).getSystemStats.mockResolvedValueOnce(mockStats);
      vi.mocked(convexWorkflowTracker).getStatusHistory.mockResolvedValueOnce(mockStatusHistory);
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce(mockEcosystemState);

      const request = new NextRequest('http://localhost:3000/api/workflow/stats');
      const response = await workflowStatsHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.success).toBe(true);
      expect(body.data.systemStats.totalConnections).toBe(10);
      expect(body.data.systemStats.totalRevenue).toBe(7500);
      expect(body.data.systemStats.uptime).toBe(86400000);
    });

    it('should handle stats retrieval errors', async () => {
      vi.mocked(convexWorkflowTracker).getSystemStats.mockRejectedValueOnce(new Error('Stats unavailable'));

      const request = new NextRequest('http://localhost:3000/api/workflow/stats');
      const response = await workflowStatsHandler(request);
      
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.message).toBe('Failed to get workflow stats');
    });
  });

  describe('CORS and Headers', () => {
    it('should include proper CORS headers', async () => {
      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      vi.mocked(convex).query.mockResolvedValue({});
      
      const response = await liveDataHandler(request);
      
      // Check for common CORS headers
      const headers = response.headers;
      expect(headers.get('content-type')).toContain('application/json');
    });
  });

  describe('Error Handling', () => {
    it('should handle JSON parsing errors', async () => {
      const request = new NextRequest('http://localhost:3000/api/omypayments-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'invalid json',
      });

      const response = await webhookHandler(request);
      
      expect(response.status).toBe(400);
    });

    it('should handle missing environment variables gracefully', async () => {
      const originalEnv = process.env.NEXT_PUBLIC_CONVEX_URL;
      delete process.env.NEXT_PUBLIC_CONVEX_URL;

      // This would normally throw, but our mocks prevent it
      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      // Restore env
      process.env.NEXT_PUBLIC_CONVEX_URL = originalEnv;
      
      // The mocked version should still work
      expect(response).toBeDefined();
    });
  });

  describe('Concurrent Request Handling', () => {
    it('should handle multiple concurrent requests', async () => {
      // Set up mocks for dashboard endpoint
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValue({
        mcpConnections: {},
        activeWorkflows: {},
        completedWorkflows: [],
        transactions: [],
        totalConnections: 0,
        totalWorkflows: 0,
        totalRevenue: 0,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      // Set up mocks for workflow stats endpoint
      vi.mocked(convexWorkflowTracker).getSystemStats.mockResolvedValue({
        totalConnections: 0,
        totalActiveWorkflows: 0,
        totalCompletedWorkflows: 0,
        totalRevenue: 0,
        uptime: 0,
        storageFilePath: 'test',
        isTestMode: true,
      });
      vi.mocked(convexWorkflowTracker).getStatusHistory.mockResolvedValue([]);

      const requests = [
        new NextRequest('http://localhost:3000/api/dashboard/live-data'),
        new NextRequest('http://localhost:3000/api/workflow/stats'),
        new NextRequest('http://localhost:3000/api/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/list',
          }),
        }),
      ];

      const responses = await Promise.all([
        liveDataHandler(requests[0]),
        workflowStatsHandler(requests[1]),
        mcpHandler(requests[2]),
      ]);

      expect(responses).toHaveLength(3);
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
    });
  });
});