import { getBaseUrl } from './utils';

export interface CreateInvoiceRequest {
  usdAmountInCents: number;
  productTitle: string;
  extraData: string;
  assetId: string;
}

export interface CreateInvoiceResponse {
  id: string;
  paymentPageLink: string;
  status: string;
}

export interface OmypaymentsError {
  error: string;
  message: string;
}

export class OmypaymentsClient {
  private apiKey: string;
  private apiUrl: string;
  private isTestMode: boolean;

  constructor() {
    this.apiKey = process.env.OMYPAYMENTS_API_KEY || '';
    this.apiUrl = process.env.NEXT_PUBLIC_OMYPAYMENTS_API_URL || 'https://api.omypayments.com';
    this.isTestMode = process.env.OMYPAYMENTS_TEST_MODE === 'true';
    
    if (!this.isTestMode && !this.apiKey) {
      throw new Error('OMYPAYMENTS_API_KEY environment variable is required');
    }
  }

  async createInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse> {
    // Test mode: return mock invoice without calling real API
    if (this.isTestMode) {
      return this.createTestInvoice(request);
    }

    // Real mode: call actual Omypayments API
    return this.createRealInvoice(request);
  }

  private async createTestInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse> {
    const mockInvoiceId = `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    console.log('🧪 TEST MODE: Creating mock invoice:', {
      id: mockInvoiceId,
      amount: request.usdAmountInCents,
      product: request.productTitle
    });

    return {
      id: mockInvoiceId,
      paymentPageLink: `${getBaseUrl()}/api/test-payment-page?id=${mockInvoiceId}&amount=${request.usdAmountInCents}&product=${encodeURIComponent(request.productTitle)}`,
      status: 'pending'
    };
  }

  private async createRealInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse> {
    const url = `${this.apiUrl}/2.0/merchant/create-invoice`;
    
    console.log('💳 [Omypayments] Creating real invoice with request:', JSON.stringify(request, null, 2));
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apiKey': this.apiKey,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      console.error('❌ [Omypayments] API error:', response.status, errorData);
      throw new Error(`Omypayments API error: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    console.log('✅ [Omypayments] Invoice created successfully:', {
      id: data.id,
      status: data.status,
      paymentPageLink: data.paymentPageLink
    });
    return data as CreateInvoiceResponse;
  }
}

// Default USDT on BNB Chain asset ID (as per technical specification)
export const DEFAULT_ASSET_ID = "9431cda0-2955-448d-a442-84dca8a12aac";
// Previous: USDT on Solana asset ID
// export const DEFAULT_ASSET_ID = "29d3c7e6-e84f-43b1-99c5-c302ce2efe48"; 