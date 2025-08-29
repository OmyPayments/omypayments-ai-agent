import { NextRequest, NextResponse } from 'next/server';
import { convexPaymentStore } from '../../../lib/convexClient';

interface OmypaymentsInvoiceResponse {
  id: string;
  status: string;
  usdAmount: string;
  productTitle: string;
  cryptoAmount: string | null;
  crypto: {
    id: string;
    title: string;
    symbol: string;
    contractAddress: string;
    decimals: number;
    logoURI: string;
  } | null;
  network: {
    id: string;
    chainId: string;
    symbol: string;
    name: string;
    networkType: string;
  } | null;
  address: string | null;
  expiredAt: string;
}

export async function POST(request: NextRequest) {
  try {
    const { serviceReferenceId, invoiceId } = await request.json();
    
    if (!serviceReferenceId && !invoiceId) {
      return NextResponse.json({ 
        error: 'Either serviceReferenceId or invoiceId is required' 
      }, { status: 400 });
    }
    
    console.log('🔄 [Sync] Starting payment status sync...');
    
    // Get payment record
    let paymentRecord;
    if (serviceReferenceId) {
      paymentRecord = await convexPaymentStore.getPayment(serviceReferenceId);
    } else {
      paymentRecord = await convexPaymentStore.getPaymentByInvoiceId(invoiceId);
    }
    
    if (!paymentRecord) {
      return NextResponse.json({ 
        error: 'Payment record not found' 
      }, { status: 404 });
    }
    
    console.log(`🔄 [Sync] Found payment: ${paymentRecord.serviceReferenceId}, Invoice: ${paymentRecord.omypaymentsInvoiceId}`);
    
    // Fetch current status from Omypayments
    const apiKey = process.env.OMYPAYMENTS_API_KEY || '';
    const apiUrl = process.env.NEXT_PUBLIC_OMYPAYMENTS_API_URL || 'https://api.omypayments.com';
    
    const response = await fetch(`${apiUrl}/1.0/merchant/invoice-data?id=${paymentRecord.omypaymentsInvoiceId}`, {
      method: 'GET',
      headers: {
        'apiKey': apiKey,
      },
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      console.error('❌ [Sync] Omypayments API error:', response.status, errorData);
      return NextResponse.json({ 
        error: 'Failed to fetch invoice from Omypayments',
        details: errorData
      }, { status: 500 });
    }
    
    const invoiceData: OmypaymentsInvoiceResponse = await response.json();
    console.log(`🔄 [Sync] Omypayments invoice status: ${invoiceData.status}`);
    
    // Map Omypayments status to our status
    let newStatus: 'PENDING_USER_PAYMENT' | 'PAID' | 'FAILED';
    switch (invoiceData.status.toLowerCase()) {
      case 'finished':
        newStatus = 'PAID';
        break;
      case 'failed':
      case 'cancelled':
      case 'rejected':
      case 'expired':
        newStatus = 'FAILED';
        break;
      default:
        newStatus = 'PENDING_USER_PAYMENT';
        break;
    }
    
    // Update status if changed
    let updated = false;
    if (paymentRecord.status !== newStatus) {
      console.log(`🔄 [Sync] Updating status from ${paymentRecord.status} to ${newStatus}`);
      updated = await convexPaymentStore.updatePaymentStatus(paymentRecord.serviceReferenceId, newStatus);
    } else {
      console.log(`🔄 [Sync] Status unchanged: ${paymentRecord.status}`);
    }
    
    return NextResponse.json({
      success: true,
      serviceReferenceId: paymentRecord.serviceReferenceId,
      invoiceId: paymentRecord.omypaymentsInvoiceId,
      previousStatus: paymentRecord.status,
      currentStatus: newStatus,
      omypaymentsStatus: invoiceData.status,
      updated,
      invoiceDetails: {
        amount: invoiceData.usdAmount,
        crypto: invoiceData.crypto?.symbol,
        network: invoiceData.network?.name,
        address: invoiceData.address,
        expiredAt: invoiceData.expiredAt
      }
    });
    
  } catch (error) {
    console.error('❌ [Sync] Error syncing payment status:', error);
    return NextResponse.json({ 
      error: 'Failed to sync payment status',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ 
    message: 'Use POST method with { serviceReferenceId } or { invoiceId }' 
  }, { status: 405 });
}