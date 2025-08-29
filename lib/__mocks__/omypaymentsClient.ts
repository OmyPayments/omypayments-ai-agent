import { vi } from 'vitest';

export const mockCreateInvoice = vi.fn();

export class OmypaymentsClient {
  createInvoice = mockCreateInvoice;
  
  constructor(_apiKey: string, _options?: unknown) {
    // Mock constructor
    this.createInvoice = mockCreateInvoice;
  }
}