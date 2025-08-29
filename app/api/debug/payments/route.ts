import { NextRequest, NextResponse } from 'next/server';
import { convexPaymentStore } from '../../../../lib/convexClient';

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 [Debug] Fetching all payments from Convex...');
    
    const allPayments = await convexPaymentStore.getAllPayments();
    
    console.log(`🔍 [Debug] Found ${allPayments?.length || 0} payments`);
    
    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const serviceRef = searchParams.get('serviceRef');
    const invoiceId = searchParams.get('invoiceId');
    
    let filteredPayments = allPayments || [];
    
    if (serviceRef) {
      filteredPayments = filteredPayments.filter(p => 
        p.serviceReferenceId.toLowerCase().includes(serviceRef.toLowerCase())
      );
      console.log(`🔍 [Debug] Filtered by serviceRef "${serviceRef}": ${filteredPayments.length} results`);
    }
    
    if (invoiceId) {
      filteredPayments = filteredPayments.filter(p => 
        p.omypaymentsInvoiceId.toLowerCase().includes(invoiceId.toLowerCase())
      );
      console.log(`🔍 [Debug] Filtered by invoiceId "${invoiceId}": ${filteredPayments.length} results`);
    }
    
    return NextResponse.json({
      success: true,
      totalPayments: allPayments?.length || 0,
      filteredPayments: filteredPayments.length,
      payments: filteredPayments.map(p => ({
        serviceReferenceId: p.serviceReferenceId,
        omypaymentsInvoiceId: p.omypaymentsInvoiceId,
        status: p.status,
        amountCents: p.amountCents,
        description: p.description,
        createdAt: new Date(p.createdAt).toISOString(),
        updatedAt: new Date(p.updatedAt).toISOString()
      }))
    });
  } catch (error) {
    console.error('❌ [Debug] Error fetching payments:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch payments',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}