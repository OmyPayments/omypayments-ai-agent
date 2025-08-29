import { NextRequest, NextResponse } from 'next/server';
import { convexPaymentStore, convexWorkflowTracker } from '../../../lib/convexClient';
import { convex } from '../../../lib/convexClient';
import { api } from '../../../convex/_generated/api';
import { getBaseUrl } from '../../../lib/utils';

// Omypayments webhook payload interface based on their documentation
interface OmypaymentsWebhookPayload {
  id: string;           // Invoice ID
  status: string;       // Payment status (e.g., "finished", "pending", "failed")
  extraData: string | null;    // Contains our internalRequestId and receivingAddress
  usdAmount: string;    // Amount in USD as string (e.g., "100.00")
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
  transfer: {
    from: string;
    hash: string;
  } | null;
}

// Transaction interface for workflow checking
interface WorkflowTransaction {
  transactionId: string;
  status: string;
  currentPhase: string;
  agentId: string;
  agentName: string;
  jobStatus: string;
  amount: number;
  description: string;
  paymentLink: string;
  imageUrl: string;
  createdAt: number;
  updatedAt: number;
  workflowType: string;
}

export async function POST(request: NextRequest) {
  try {
    console.log('📥 [Convex] Webhook received');

    // Check for test mode
    const isTestMode = process.env.OMYPAYMENTS_TEST_MODE === 'true';

    let payload;
    try {
      payload = await request.json();
    } catch (jsonError) {
      console.error('❌ [Convex] JSON parsing error:', jsonError);
      return NextResponse.json({ 
        error: 'Invalid JSON in request body',
        details: jsonError instanceof Error ? jsonError.message : 'JSON parsing failed'
      }, { status: 400 });
    }

    if (isTestMode) {
      // Test mode: simplified webhook simulation
      console.log('🧪 [Convex] Test mode webhook payload:', JSON.stringify(payload, null, 2));
      
      // Try different possible field names for invoice ID
      let invoiceId = payload.invoiceId || payload.id || payload.invoice_id || payload.paymentId;
      const status = payload.status || 'finished';
      
      // If still no invoice ID found in test mode, generate one
      if (!invoiceId || invoiceId === 'undefined' || invoiceId === 'null') {
        invoiceId = `test_webhook_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        console.log(`🧪 [Convex] Generated test invoice ID: ${invoiceId}`);
      }
      
      console.log(`🧪 [Convex] Extracted: invoiceId=${invoiceId}, status=${status}`);
      return await handleTestPayment(invoiceId, status);
    } else {
      // Real mode: actual Omypayments webhook
      console.log('💰 [Convex] Real webhook payload:', JSON.stringify(payload, null, 2));
      return await handleRealPayment(payload);
    }
  } catch (error) {
    console.error('❌ [Convex] Webhook processing error:', error);
    return NextResponse.json({ 
      error: 'Webhook processing failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// Helper function to check if workflow exists
async function checkWorkflowExists(serviceReferenceId: string): Promise<boolean> {
  try {
    console.log(`🔍 [Convex] Checking if workflow exists for: ${serviceReferenceId}`);
    const transactions = await convex.query(api.workflows.getSimpleTransactions, {});
    
    const existingWorkflow = transactions?.find((tx: WorkflowTransaction) => tx.transactionId === serviceReferenceId);
    const exists = !!existingWorkflow;
    
    console.log(`🔍 [Convex] Workflow ${exists ? 'EXISTS' : 'NOT FOUND'} for: ${serviceReferenceId}`);
    if (exists) {
      console.log(`🔍 [Convex] Existing workflow status: ${existingWorkflow.status}, phase: ${existingWorkflow.currentPhase}`);
    }
    
    return exists;
  } catch (error) {
    console.error(`⚠️ [Convex] Error checking workflow existence:`, error);
    return false; // Assume no workflow exists if check fails
  }
}

// Handle test mode payments
async function handleTestPayment(invoiceId: string, status: string) {
  console.log(`🧪 [Convex] Test payment: ${invoiceId}, status: ${status}`);
  
  // Find payment by invoice ID directly
  let paymentRecord = await convexPaymentStore.getPaymentByInvoiceId(invoiceId);
  
  if (!paymentRecord) {
    console.log(`🧪 [Convex] Test payment record not found, creating fallback record for: ${invoiceId}`);
    
    // In test mode, create a fallback payment record
    const fallbackServiceReferenceId = `fallback_${invoiceId}`;
    await convexPaymentStore.addPayment({
      serviceReferenceId: fallbackServiceReferenceId,
      omypaymentsInvoiceId: invoiceId,
      amountCents: 500, // Default test amount
      status: 'PENDING_USER_PAYMENT',
      description: 'Test payment simulation'
    });
    
    paymentRecord = await convexPaymentStore.getPaymentByInvoiceId(invoiceId);
    console.log(`🧪 [Convex] Created fallback payment record for serviceReferenceId: ${fallbackServiceReferenceId}`);
  }

  if (!paymentRecord) {
    console.error(`🧪 [Convex] Test payment record still not found after fallback creation: ${invoiceId}`);
    return NextResponse.json({ error: 'Payment record not found' }, { status: 404 });
  }

  // For test payments, always mark as PAID when status is 'finished'
  const newStatus = status === 'finished' ? 'PAID' : 'FAILED';
  
  const updated = await convexPaymentStore.updatePaymentStatus(paymentRecord.serviceReferenceId, newStatus);
  
  if (updated) {
    console.log(`🧪 [Convex] Test payment ${newStatus} for serviceReferenceId: ${paymentRecord.serviceReferenceId}`);
    
    // Track payment confirmation in workflow tracker
    if (newStatus === 'PAID') {
      try {
        // **FIX**: Actually check if workflow exists instead of hardcoding false
        const hasActiveWorkflow = await checkWorkflowExists(paymentRecord.serviceReferenceId);

        if (!hasActiveWorkflow) {
          console.log(`🧪 [Convex] No existing workflow found for ${paymentRecord.serviceReferenceId}, creating new workflow`);
          
          // Create a new workflow record since none exists
          const connectionId = await convexWorkflowTracker.registerConnection({
            hostName: 'Test Payment Connection',
            agentType: 'fluxo-image-test',
          });
          
          await convexWorkflowTracker.startWorkflow(
            paymentRecord.serviceReferenceId,
            connectionId,
            paymentRecord.amountCents,
            'Test payment simulation'
          );
          
          // Update with test payment details
          await convexWorkflowTracker.updateWorkflowPayment(
            paymentRecord.serviceReferenceId,
            invoiceId,
            `${getBaseUrl()}/api/test-payment-page?id=${invoiceId}`
          );
        } else {
          console.log(`✅ [Convex] Found existing workflow for ${paymentRecord.serviceReferenceId}, confirming payment`);
        }
        
        // Always confirm payment regardless of whether workflow existed
        await convexWorkflowTracker.confirmPayment(paymentRecord.serviceReferenceId);
        console.log(`✅ [Convex] Payment confirmed for workflow: ${paymentRecord.serviceReferenceId}`);
        
      } catch (workflowError) {
        console.error(`⚠️ [Convex] Failed to update test workflow (payment still updated):`, workflowError);
      }
    }
  }

  return NextResponse.json({ 
    success: true, 
    message: 'Test payment processed successfully',
    serviceReferenceId: paymentRecord.serviceReferenceId,
    newStatus
  });
}

// Handle real Omypayments webhooks
async function handleRealPayment(payload: OmypaymentsWebhookPayload) {
  const { id: omypaymentsInvoiceId, status, extraData, usdAmount } = payload;
  
  console.log(`🔍 [Convex] Processing webhook for invoice ID: ${omypaymentsInvoiceId}`);
  console.log(`🔍 [Convex] Status: ${status}, Amount: ${usdAmount}, ExtraData: ${extraData || 'null'}`);
  
  // Log transfer details if payment is finished
  if (status === 'finished' && payload.transfer) {
    console.log(`🔍 [Convex] Transfer details - From: ${payload.transfer.from}, Hash: ${payload.transfer.hash}`);
  }

  // Parse extraData to get our internal serviceReferenceId
  // Format is: "internalRequestId=serviceRef123,receivingAddress=address123"
  let serviceReferenceId: string | null = null;
  
  if (extraData) {
    try {
      // Handle different possible formats of extraData
      const extraDataPairs = extraData.split(',');
      for (const pair of extraDataPairs) {
        const [key, value] = pair.split('=');
        if (key && key.trim() === 'internalRequestId' && value) {
          serviceReferenceId = value.trim();
          break;
        }
      }
    } catch (parseError) {
      console.error('❌ [Convex] Error parsing extraData:', parseError);
      console.error('❌ [Convex] ExtraData value:', extraData);
    }
  }

  if (!serviceReferenceId) {
    console.log('⏭️ [Convex] Could not extract serviceReferenceId from extraData:', extraData);
    console.log('⏭️ [Convex] Full payload:', JSON.stringify(payload, null, 2));
    
    // Try to find payment by invoice ID as fallback
    console.log('🔍 [Convex] Attempting to find payment by invoice ID:', omypaymentsInvoiceId);
    const paymentByInvoice = await convexPaymentStore.getPaymentByInvoiceId(omypaymentsInvoiceId);
    
    if (paymentByInvoice) {
      serviceReferenceId = paymentByInvoice.serviceReferenceId;
      console.log('✅ [Convex] Found payment via invoice ID lookup. ServiceReferenceId:', serviceReferenceId);
    } else {
      console.log('⏭️ [Convex] No payment found for invoice ID. Assuming this is a non-fluxo webhook, skipping processing');
      return NextResponse.json({ 
        success: true,
        message: 'Webhook not for fluxo-v3, skipping' 
      }, { status: 200 });
    }
  }

  console.log(`💰 [Convex] Processing real payment webhook for serviceReferenceId: ${serviceReferenceId}, status: ${status}`);

  // Find the payment record by invoice ID
  const paymentRecord = await convexPaymentStore.getPaymentByInvoiceId(omypaymentsInvoiceId);
  
  if (!paymentRecord) {
    console.error(`❌ [Convex] Payment record not found for invoice ID: ${omypaymentsInvoiceId}`);
    
    // Log all payments to help debug
    console.log(`🔍 [Convex] Attempting to list all payments for debugging...`);
    try {
      const allPayments = await convexPaymentStore.getAllPayments();
      console.log(`🔍 [Convex] Found ${allPayments?.length || 0} total payments in database`);
      if (allPayments && allPayments.length > 0) {
        console.log(`🔍 [Convex] Recent payment invoice IDs:`);
        allPayments.slice(0, 10).forEach(p => {
          console.log(`  - Invoice ID: ${p.omypaymentsInvoiceId}, Service Ref: ${p.serviceReferenceId}, Status: ${p.status}`);
        });
        
        // Check if this might be a test invoice or different environment
        console.log(`🔍 [Convex] Checking for partial matches...`);
        const partialMatches = allPayments.filter(p => 
          p.omypaymentsInvoiceId.includes(omypaymentsInvoiceId.substring(0, 8)) ||
          omypaymentsInvoiceId.includes(p.omypaymentsInvoiceId.substring(0, 8))
        );
        if (partialMatches.length > 0) {
          console.log(`🔍 [Convex] Found ${partialMatches.length} partial matches:`);
          partialMatches.forEach(p => {
            console.log(`  - Partial match: ${p.omypaymentsInvoiceId}`);
          });
        }
      }
    } catch (debugError) {
      console.error(`⚠️ [Convex] Failed to list payments for debugging:`, debugError);
    }
    
    // For finished payments without a record, this might be from a different environment or manual payment
    if (status === 'finished') {
      console.warn(`⚠️ [Convex] Received 'finished' webhook for unknown invoice ${omypaymentsInvoiceId}`);
      console.warn(`⚠️ [Convex] This might be from a manual payment or different environment`);
    }
    
    return NextResponse.json({ 
      error: 'Payment record not found',
      invoiceId: omypaymentsInvoiceId,
      status: status,
      message: 'This invoice was not created through this system'
    }, { status: 404 });
  }

  // Verify the serviceReferenceId matches
  if (paymentRecord.serviceReferenceId !== serviceReferenceId) {
    console.error(`❌ [Convex] ServiceReferenceId mismatch. Expected: ${paymentRecord.serviceReferenceId}, Got: ${serviceReferenceId}`);
    return NextResponse.json({ error: 'ServiceReferenceId mismatch' }, { status: 400 });
  }

  // Update payment status based on Omypayments status
  let newStatus: 'PENDING_USER_PAYMENT' | 'PAID' | 'FAILED';
  
  switch (status.toLowerCase()) {
    case 'finished':
      newStatus = 'PAID';
      console.log(`✅ [Convex] Real payment confirmed for serviceReferenceId: ${serviceReferenceId}`);
      break;
    case 'failed':
    case 'cancelled':
    case 'rejected':
    case 'expired':
      newStatus = 'FAILED';
      console.log(`❌ [Convex] Real payment failed/rejected for serviceReferenceId: ${serviceReferenceId}, status: ${status}`);
      break;
    case 'pending':
    case 'new':
      newStatus = 'PENDING_USER_PAYMENT';
      console.log(`⏳ [Convex] Real payment still pending for serviceReferenceId: ${serviceReferenceId}, status: ${status}`);
      break;
    default:
      console.warn(`⚠️ [Convex] Unknown payment status: ${status}, treating as pending`);
      newStatus = 'PENDING_USER_PAYMENT';
      break;
  }

  // Update the payment status in Convex
  const updated = await convexPaymentStore.updatePaymentStatus(serviceReferenceId, newStatus);
  
  if (updated) {
    console.log(`✅ [Convex] Successfully updated real payment status to ${newStatus} for serviceReferenceId: ${serviceReferenceId}`);
    
    // Track payment confirmation in workflow tracker
    if (newStatus === 'PAID') {
      try {
        // **FIX**: Actually check if workflow exists instead of hardcoding false
        const hasActiveWorkflow = await checkWorkflowExists(serviceReferenceId);

        if (!hasActiveWorkflow) {
          console.log(`🔧 [Convex] No existing workflow found for ${serviceReferenceId}, creating new workflow`);
          
          // Create a new workflow record since none exists
          const connectionId = await convexWorkflowTracker.registerConnection({
            hostName: 'Real Payment Connection',
            agentType: 'fluxo-image',
          });
          
          await convexWorkflowTracker.startWorkflow(
            serviceReferenceId,
            connectionId,
            paymentRecord.amountCents,
            payload.productTitle || 'Payment via webhook'
          );
          
          // Update with payment details
          await convexWorkflowTracker.updateWorkflowPayment(
            serviceReferenceId,
            omypaymentsInvoiceId,
            `https://pp.omypayments.com/?id=${omypaymentsInvoiceId}`
          );
        } else {
          console.log(`✅ [Convex] Found existing workflow for ${serviceReferenceId}, confirming payment`);
        }
        
        // Always confirm payment regardless of whether workflow existed
        await convexWorkflowTracker.confirmPayment(serviceReferenceId);
        console.log(`✅ [Convex] Payment confirmed for workflow: ${serviceReferenceId}`);
        
      } catch (workflowError) {
        console.error(`⚠️ [Convex] Failed to update workflow (payment still updated):`, workflowError);
      }
    }
  } else {
    console.error(`❌ [Convex] Failed to update real payment status for serviceReferenceId: ${serviceReferenceId}`);
  }

  // Respond with 200 OK to acknowledge receipt of the webhook
  return NextResponse.json({ 
    success: true, 
    message: 'Real webhook processed successfully',
    serviceReferenceId,
    newStatus
  });
}

// Handle unsupported HTTP methods
export async function GET() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}
export async function PUT() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}
export async function DELETE() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
} 