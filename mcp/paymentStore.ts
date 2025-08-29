import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

export interface PaymentRecord {
  serviceReferenceId: string;
  omypaymentsInvoiceId: string;
  amountCents: number;
  status: 'PENDING_USER_PAYMENT' | 'PAID' | 'FAILED';
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentAddData {
  serviceReferenceId: string;
  omypaymentsInvoiceId: string;
  amountCents: number;
  status: 'PENDING_USER_PAYMENT' | 'PAID' | 'FAILED';
}

export class PaymentStore {
  private store: Map<string, PaymentRecord> = new Map();
  private storePath: string;

  constructor(storePath?: string) {
    this.storePath = storePath || join(process.cwd(), 'payment-store.json');
    
    // Only load from file if not in test environment
    if (process.env.NODE_ENV !== 'test') {
      this.loadFromFile();
    }
  }

  // Clear the store (useful for testing)
  clear(): void {
    this.store.clear();
    if (process.env.NODE_ENV !== 'test') {
      this.saveToFile();
    }
  }

  private loadFromFile(): void {
    try {
      if (existsSync(this.storePath)) {
        const data = readFileSync(this.storePath, 'utf-8');
        const records: PaymentRecord[] = JSON.parse(data);
        
        // Convert date strings back to Date objects
        records.forEach(record => {
          record.createdAt = new Date(record.createdAt);
          record.updatedAt = new Date(record.updatedAt);
          this.store.set(record.serviceReferenceId, record);
        });
        
        console.log(`📁 Loaded ${records.length} payment records from ${this.storePath}`);
      } else {
        console.log('📁 No existing payment store found, starting fresh');
      }
    } catch (error) {
      console.error('❌ Error loading payment store:', error);
    }
  }

  private saveToFile(): void {
    // Skip file operations in test environment
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    
    try {
      const records = Array.from(this.store.values());
      writeFileSync(this.storePath, JSON.stringify(records, null, 2), 'utf-8');
      console.log(`💾 Saved ${records.length} payment records to ${this.storePath}`);
    } catch (error) {
      console.error('❌ Error saving payment store:', error);
    }
  }

  addPayment(data: PaymentAddData): void {
    const now = new Date();
    const record: PaymentRecord = {
      ...data,
      createdAt: now,
      updatedAt: now
    };
    
    this.store.set(data.serviceReferenceId, record);
    this.saveToFile();
    console.log(`➕ Added payment record: ${data.serviceReferenceId}`);
  }

  getPayment(serviceReferenceId: string): PaymentRecord | undefined {
    return this.store.get(serviceReferenceId);
  }

  updatePaymentStatus(serviceReferenceId: string, status: PaymentRecord['status']): boolean {
    const record = this.store.get(serviceReferenceId);
    if (record) {
      record.status = status;
      record.updatedAt = new Date();
      this.store.set(serviceReferenceId, record);
      this.saveToFile();
      console.log(`🔄 Updated payment status: ${serviceReferenceId} -> ${status}`);
      return true;
    }
    console.log(`❌ Payment record not found for update: ${serviceReferenceId}`);
    return false;
  }

  getPaymentByInvoiceId(invoiceId: string): PaymentRecord | undefined {
    for (const record of this.store.values()) {
      if (record.omypaymentsInvoiceId === invoiceId) {
        return record;
      }
    }
    return undefined;
  }

  getAllPayments(): PaymentRecord[] {
    return Array.from(this.store.values());
  }

  cleanupOldPayments(daysOld: number = 30): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    let deletedCount = 0;
    for (const [serviceReferenceId, record] of this.store.entries()) {
      if (record.createdAt < cutoffDate) {
        this.store.delete(serviceReferenceId);
        deletedCount++;
      }
    }
    
    if (deletedCount > 0) {
      this.saveToFile();
      console.log(`🗑️ Cleaned up ${deletedCount} old payment records`);
    }
    
    return deletedCount;
  }
}

// Create singleton instance for production use
export const paymentStore = new PaymentStore(); 