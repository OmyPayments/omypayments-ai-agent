import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { handler } from '../../mcp/server';

// Mock all dependencies
vi.mock('../../mcp/tools/generateImage');
vi.mock('../../mcp/tools/initiatePayment');
vi.mock('../../mcp/tools/getPaymentStatus');
vi.mock('../../mcp/tools/getImageGenerationStatus');
vi.mock('../../mcp/tools/manualProcessJobs');
vi.mock('../../lib/convexClient');

// Helper function to create a NextRequest
function createRequest(method: string, body: any, headers: Record<string, string> = {}) {
  const url = 'http://localhost:3000/api/mcp';
  const requestInit: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Test MCP Client/1.0.0',
      ...headers,
    },
  };
  
  // Only add body for methods that support it
  if (method !== 'GET' && method !== 'HEAD') {
    requestInit.body = JSON.stringify(body);
  }
  
  return new NextRequest(url, requestInit);
}

// Helper function to create JSON-RPC requests
function createJsonRpcRequest(method: string, params?: any, id: string | number = 1) {
  return {
    jsonrpc: '2.0' as const,
    id,
    method,
    params,
  };
}

describe('MCP Server Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock console methods to reduce noise in tests
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('HTTP Method Validation', () => {
    it('should reject non-POST requests', async () => {
      const request = createRequest('GET', {});
      const response = await handler(request);
      
      expect(response.status).toBe(405);
      
      const body = await response.json();
      expect(body).toEqual({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed' },
        id: null,
      });
    });

    it('should accept POST requests', async () => {
      const request = createRequest('POST', createJsonRpcRequest('initialize'));
      const response = await handler(request);
      
      expect(response.status).toBe(200);
    });
  });

  describe('Initialize Protocol', () => {
    it('should handle initialize request with default protocol version', async () => {
      const initRequest = createJsonRpcRequest('initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'Test Client', version: '1.0.0' },
      });
      
      const request = createRequest('POST', initRequest);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.jsonrpc).toBe('2.0');
      expect(body.id).toBe(1);
      expect(body.result.serverInfo).toEqual({
        name: 'fluxo-v3',
        version: '0.1.0',
      });
      expect(body.result.protocolVersion).toBe('2024-11-05');
      expect(body.result.capabilities.tools).toBeDefined();
    });

    it('should handle unsupported protocol version with fallback', async () => {
      const initRequest = createJsonRpcRequest('initialize', {
        protocolVersion: '2023-01-01', // Unsupported version
        capabilities: {},
        clientInfo: { name: 'Test Client', version: '1.0.0' },
      });
      
      const request = createRequest('POST', initRequest);
      const response = await handler(request);
      
      const body = await response.json();
      expect(body.result.protocolVersion).toBe('2024-11-05'); // Fallback to first supported
    });

    it('should register all expected tools in capabilities', async () => {
      const initRequest = createJsonRpcRequest('initialize');
      const request = createRequest('POST', initRequest);
      const response = await handler(request);
      
      const body = await response.json();
      const tools = body.result.capabilities.tools;
      
      expect(tools).toHaveProperty('generate_image_after_payment');
      expect(tools).toHaveProperty('initiate_payment_for_service');
      expect(tools).toHaveProperty('get_payment_status');
      expect(tools).toHaveProperty('get_image_generation_status');
      expect(tools).toHaveProperty('manual_process_jobs');
    });
  });

  describe('Tool Listing', () => {
    it('should handle tools/list request', async () => {
      const listRequest = createJsonRpcRequest('tools/list');
      const request = createRequest('POST', listRequest);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.result.tools).toHaveLength(5);
      
      const toolNames = body.result.tools.map((tool: any) => tool.name);
      expect(toolNames).toContain('generate_image_after_payment');
      expect(toolNames).toContain('initiate_payment_for_service');
      expect(toolNames).toContain('get_payment_status');
      expect(toolNames).toContain('get_image_generation_status');
      expect(toolNames).toContain('manual_process_jobs');
    });

    it('should handle legacy listTools request', async () => {
      const listRequest = createJsonRpcRequest('listTools');
      const request = createRequest('POST', listRequest);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.result.tools).toHaveLength(5);
    });

    it('should include correct tool schemas', async () => {
      const listRequest = createJsonRpcRequest('tools/list');
      const request = createRequest('POST', listRequest);
      const response = await handler(request);
      
      const body = await response.json();
      const generateImageTool = body.result.tools.find(
        (tool: any) => tool.name === 'generate_image_after_payment'
      );
      
      expect(generateImageTool.inputSchema.properties).toHaveProperty('prompt');
      expect(generateImageTool.inputSchema.properties).toHaveProperty('paymentConfirmationReference');
      expect(generateImageTool.inputSchema.required).toEqual(['prompt', 'paymentConfirmationReference']);
    });
  });

  describe('Tool Execution', () => {
    beforeEach(async () => {
      // Mock the tool implementations
      const { generateImageAfterPayment } = vi.mocked(
        await import('../../mcp/tools/generateImage')
      );
      const { handleInitiatePayment } = vi.mocked(
        await import('../../mcp/tools/initiatePayment')
      );
      const { handleGetPaymentStatus } = vi.mocked(
        await import('../../mcp/tools/getPaymentStatus')
      );
      const { getImageGenerationStatus } = vi.mocked(
        await import('../../mcp/tools/getImageGenerationStatus')
      );
      const { manualProcessJobs } = vi.mocked(
        await import('../../mcp/tools/manualProcessJobs')
      );

      generateImageAfterPayment.execute = vi.fn().mockResolvedValue({
        status: 'IMAGE_GENERATION_STARTED',
        jobId: 'img_123_abcd',
        imageUrl: '',
        message: 'Job created successfully',
      });

      handleInitiatePayment.mockResolvedValue({
        status: 'PAYMENT_PENDING_USER_ACTION',
        invoiceId: 'inv_123',
        paymentUrl: 'https://pay.example.com/inv_123',
        serviceReferenceId: 'service_123',
      });

      handleGetPaymentStatus.mockResolvedValue({
        status: 'PAID',
        serviceReferenceId: 'service_123',
      });

      getImageGenerationStatus.execute = vi.fn().mockResolvedValue({
        status: 'COMPLETED',
        jobId: 'img_123_abcd',
        serviceReferenceId: 'service_123',
        imageUrl: 'https://example.com/image.jpg',
        message: 'Image generated successfully',
      });

      manualProcessJobs.execute = vi.fn().mockResolvedValue({
        success: true,
        message: 'Processing completed',
        processedJobs: 2,
        failedJobs: 0,
      });
    });

    it('should handle generate_image_after_payment tool call', async () => {
      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'generate_image_after_payment',
        arguments: {
          prompt: 'A beautiful sunset',
          paymentConfirmationReference: 'payment_123',
        },
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.result.content[0].type).toBe('text');
      
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('IMAGE_GENERATION_STARTED');
      expect(result.jobId).toBe('img_123_abcd');
    });

    it('should handle initiate_payment_for_service tool call', async () => {
      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'initiate_payment_for_service',
        arguments: {
          serviceReferenceId: 'service_123',
          amountCents: 500,
          description: 'Image generation service',
        },
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('PAYMENT_PENDING_USER_ACTION');
      expect(result.invoiceId).toBe('inv_123');
    });

    it('should handle get_payment_status tool call', async () => {
      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'get_payment_status',
        arguments: {
          serviceReferenceId: 'service_123',
        },
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('PAID');
      expect(result.serviceReferenceId).toBe('service_123');
    });

    it('should handle get_image_generation_status tool call', async () => {
      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'get_image_generation_status',
        arguments: {
          jobId: 'img_123_abcd',
        },
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('COMPLETED');
      expect(result.jobId).toBe('img_123_abcd');
    });

    it('should handle manual_process_jobs tool call', async () => {
      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'manual_process_jobs',
        arguments: {
          force: true,
        },
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      expect(result.success).toBe(true);
      expect(result.processedJobs).toBe(2);
    });

    it('should handle unknown tool calls', async () => {
      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'unknown_tool',
        arguments: {},
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.error.code).toBe(-32601);
      expect(body.error.message).toBe('Tool not found');
    });

    it('should handle tool execution errors', async () => {
      const { generateImageAfterPayment } = vi.mocked(
        await import('../../mcp/tools/generateImage')
      );
      generateImageAfterPayment.execute = vi.fn().mockRejectedValue(new Error('Test error'));

      const toolCall = createJsonRpcRequest('tools/call', {
        name: 'generate_image_after_payment',
        arguments: {
          prompt: 'Test prompt',
          paymentConfirmationReference: 'payment_123',
        },
      });
      
      const request = createRequest('POST', toolCall);
      const response = await handler(request);
      
      expect(response.status).toBe(500);
      
      const body = await response.json();
      expect(body.error.code).toBe(-32603);
      expect(body.error.message).toBe('Test error');
    });
  });

  describe('Connection Management', () => {
    it('should handle different user agents', async () => {
      const claudeRequest = createRequest(
        'POST',
        createJsonRpcRequest('initialize'),
        { 'User-Agent': 'Claude Desktop/1.0.0' }
      );
      
      const response = await claudeRequest.text().then(() => handler(claudeRequest));
      expect(response.status).toBe(200);
    });

    it('should handle missing user agent', async () => {
      const request = createRequest('POST', createJsonRpcRequest('initialize'), {});
      delete (request.headers as any)['user-agent'];
      
      const response = await handler(request);
      expect(response.status).toBe(200);
    });
  });

  describe('Protocol Notifications', () => {
    it('should handle notifications/registerCapabilities', async () => {
      const notification = createJsonRpcRequest('notifications/registerCapabilities', {
        capabilities: ['tools'],
      });
      
      const request = createRequest('POST', notification);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.result).toEqual({});
    });

    it('should handle notifications/initialized', async () => {
      const notification = createJsonRpcRequest('notifications/initialized');
      
      const request = createRequest('POST', notification);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.result).toEqual({});
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed JSON', async () => {
      const url = 'http://localhost:3000/api/mcp';
      const requestInit: RequestInit = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'invalid json',
      };
      
      const request = new NextRequest(url, requestInit);
      const response = await handler(request);
      
      expect(response.status).toBe(200); // JSON-RPC error response
      
      const body = await response.json();
      expect(body.error.code).toBe(-32603);
    });

    it('should handle unknown methods', async () => {
      const unknownMethod = createJsonRpcRequest('unknown_method');
      
      const request = createRequest('POST', unknownMethod);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.error.code).toBe(-32601);
      expect(body.error.message).toBe('Method not found');
    });

    it('should handle requests without ID', async () => {
      const notification = {
        jsonrpc: '2.0' as const,
        method: 'unknown_notification',
      };
      
      const request = createRequest('POST', notification);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      expect(body.error.code).toBe(-32601);
    });
  });

  describe('Legacy Method Support', () => {
    it('should support legacy callTool method', async () => {
      const { handleGetPaymentStatus } = vi.mocked(
        await import('../../mcp/tools/getPaymentStatus')
      );
      handleGetPaymentStatus.mockResolvedValue({
        status: 'PAID',
        serviceReferenceId: 'service_123',
      });

      const legacyCall = createJsonRpcRequest('callTool', {
        name: 'get_payment_status',
        arguments: { serviceReferenceId: 'service_123' },
      });
      
      const request = createRequest('POST', legacyCall);
      const response = await handler(request);
      
      expect(response.status).toBe(200);
      
      const body = await response.json();
      const result = JSON.parse(body.result.content[0].text);
      expect(result.status).toBe('PAID');
    });
  });
});