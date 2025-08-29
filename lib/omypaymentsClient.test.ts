import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OmypaymentsClient, DEFAULT_ASSET_ID } from './omypaymentsClient';

// Mock the utils module
vi.mock('./utils', () => ({
  getBaseUrl: () => 'http://localhost:3000',
}));

describe('OmypaymentsClient', () => {
  let originalEnv: NodeJS.ProcessEnv;
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    // Save original env and fetch
    originalEnv = { ...process.env };
    originalFetch = global.fetch;
    // Reset mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Restore original env and fetch
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  describe('constructor', () => {
    it('should initialize with environment variables', () => {
      process.env.OMYPAYMENTS_API_KEY = 'test-api-key';
      process.env.NEXT_PUBLIC_OMYPAYMENTS_API_URL = 'https://test.api.com';
      process.env.OMYPAYMENTS_TEST_MODE = 'false';

      const client = new OmypaymentsClient();
      expect(client).toBeDefined();
    });

    it('should throw error if API key is missing in non-test mode', () => {
      delete process.env.OMYPAYMENTS_API_KEY;
      process.env.OMYPAYMENTS_TEST_MODE = 'false';

      expect(() => new OmypaymentsClient()).toThrow('OMYPAYMENTS_API_KEY environment variable is required');
    });

    it('should not throw error if API key is missing in test mode', () => {
      delete process.env.OMYPAYMENTS_API_KEY;
      process.env.OMYPAYMENTS_TEST_MODE = 'true';

      expect(() => new OmypaymentsClient()).not.toThrow();
    });

    it('should use default API URL if not specified', () => {
      process.env.OMYPAYMENTS_API_KEY = 'test-api-key';
      delete process.env.NEXT_PUBLIC_OMYPAYMENTS_API_URL;

      const client = new OmypaymentsClient();
      expect(client).toBeDefined();
    });
  });

  describe('createInvoice', () => {
    describe('test mode', () => {
      beforeEach(() => {
        process.env.OMYPAYMENTS_TEST_MODE = 'true';
      });

      it('should create mock invoice in test mode', async () => {
        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: 500,
          productTitle: 'Test Product',
          extraData: 'test=123',
          assetId: DEFAULT_ASSET_ID,
        };

        const result = await client.createInvoice(request);

        expect(result).toMatchObject({
          id: expect.stringMatching(/^test_\d+_[a-z0-9]+$/),
          paymentPageLink: expect.stringContaining('http://localhost:3000/api/test-payment-page'),
          status: 'pending',
        });
        expect(result.paymentPageLink).toContain('amount=500');
        expect(result.paymentPageLink).toContain('product=Test%20Product');
      });

      it('should generate unique invoice IDs in test mode', async () => {
        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: 500,
          productTitle: 'Test Product',
          extraData: 'test=123',
          assetId: DEFAULT_ASSET_ID,
        };

        const result1 = await client.createInvoice(request);
        const result2 = await client.createInvoice(request);

        expect(result1.id).not.toBe(result2.id);
      });
    });

    describe('real mode', () => {
      let mockFetch: ReturnType<typeof vi.fn>;

      beforeEach(() => {
        process.env.OMYPAYMENTS_API_KEY = 'test-api-key';
        process.env.NEXT_PUBLIC_OMYPAYMENTS_API_URL = 'https://api.test.com';
        process.env.OMYPAYMENTS_TEST_MODE = 'false';
        
        // Create a fresh mock for each test
        mockFetch = vi.fn();
        global.fetch = mockFetch;
      });

      it('should call real API with correct parameters', async () => {
        const mockResponse = {
          id: 'real_invoice_123',
          paymentPageLink: 'https://pp.omypayments.com/?id=real_invoice_123',
          status: 'pending',
        };

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => mockResponse,
        } as Response);

        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: 1000,
          productTitle: 'Real Product',
          extraData: 'order=456',
          assetId: DEFAULT_ASSET_ID,
        };

        const result = await client.createInvoice(request);

        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.test.com/2.0/merchant/create-invoice',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apiKey': 'test-api-key',
            },
            body: JSON.stringify(request),
          }
        );
        expect(result).toEqual(mockResponse);
      });

      it('should handle API error responses', async () => {
        const mockErrorResponse = {
          error: 'invalid_request',
          message: 'Invalid amount',
        };

        mockFetch.mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: async () => mockErrorResponse,
        } as Response);

        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: -100,
          productTitle: 'Invalid Product',
          extraData: '',
          assetId: DEFAULT_ASSET_ID,
        };

        await expect(client.createInvoice(request)).rejects.toThrow(
          'Omypayments API error: 400 - {"error":"invalid_request","message":"Invalid amount"}'
        );
      });

      it('should handle network errors', async () => {
        mockFetch.mockRejectedValueOnce(new Error('Network error'));

        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: 500,
          productTitle: 'Test Product',
          extraData: '',
          assetId: DEFAULT_ASSET_ID,
        };

        await expect(client.createInvoice(request)).rejects.toThrow('Network error');
      });

      it('should handle JSON parsing errors', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: async () => {
            throw new Error('Invalid JSON');
          },
        } as unknown as Response);

        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: 500,
          productTitle: 'Test Product',
          extraData: '',
          assetId: DEFAULT_ASSET_ID,
        };

        await expect(client.createInvoice(request)).rejects.toThrow(
          'Omypayments API error: 500 - {"error":"Unknown error"}'
        );
      });

      it('should handle successful response with additional fields', async () => {
        const mockResponse = {
          id: 'invoice_123',
          paymentPageLink: 'https://pp.omypayments.com/?id=invoice_123',
          status: 'pending',
          usdAmount: '5.00',
          cryptoAmount: null,
          expiredAt: '2025-01-01 00:00:00',
        };

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => mockResponse,
        } as Response);

        const client = new OmypaymentsClient();
        const request = {
          usdAmountInCents: 500,
          productTitle: 'Test Product',
          extraData: 'metadata=test',
          assetId: DEFAULT_ASSET_ID,
        };

        const result = await client.createInvoice(request);

        expect(result).toEqual(mockResponse);
      });
    });
  });

  describe('DEFAULT_ASSET_ID', () => {
    it('should export the correct default asset ID', () => {
      expect(DEFAULT_ASSET_ID).toBe('29d3c7e6-e84f-43b1-99c5-c302ce2efe48');
    });
  });
});