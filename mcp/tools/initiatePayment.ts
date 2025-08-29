import { z } from 'zod';
import { convexPaymentStore, convexWorkflowTracker } from '../../lib/convexClient';
import { OmypaymentsClient, DEFAULT_ASSET_ID } from '../../lib/omypaymentsClient';

// Input schema based on FR-V2.2.1
export const InitiatePaymentInputSchema = z.object({
  serviceReferenceId: z.string()
    .min(1, 'Service reference ID cannot be empty')
    .describe('Unique identifier for the service (e.g., image generation task ID)'),
  amountCents: z.number()
    .int('Amount must be a whole number')
    .positive('Amount must be greater than 0')
    .describe('Amount to be paid in cents (e.g., 500 for $5.00)'),
  description: z.string()
    .min(1, 'Description cannot be empty')
    .describe('Description of the service for the invoice')
});

// Output schema based on FR-V2.2.2
export const InitiatePaymentOutputSchema = z.object({
  omypaymentsPaymentLink: z.string().url().describe('URL for the user to complete the payment via Omypayments'),
  status: z.enum(['PAYMENT_PENDING_USER_ACTION', 'ERROR_CREATING_INVOICE']).describe('Status of the payment initiation'),
  serviceReferenceId: z.string().describe('The serviceReferenceId passed in the request'),
  omypaymentsInvoiceId: z.string().describe('The invoice ID from Omypayments')
});

export type InitiatePaymentInput = z.infer<typeof InitiatePaymentInputSchema>;
export type InitiatePaymentOutput = z.infer<typeof InitiatePaymentOutputSchema>;

export async function handleInitiatePayment(
  input: InitiatePaymentInput,
  connectionId?: string // Optional connection ID for workflow tracking
): Promise<InitiatePaymentOutput> {
  try {
    console.log(`💳 [Convex] Initiating payment for service: ${input.serviceReferenceId}, amount: ${input.amountCents} cents`);

    // Initialize Omypayments client
    const omypaymentsClient = new OmypaymentsClient();

    // Format extraData as specified in technical specification
    const receivingAddress = process.env.OMYPAYMENTS_RECEIVING_ADDRESS || 'default';
    const extraData = `internalRequestId=${input.serviceReferenceId},receivingAddress=${receivingAddress}`;
    
    console.log('📦 [Convex] Creating invoice with extraData:', extraData);

    // Create invoice via Omypayments API
    const invoiceResponse = await omypaymentsClient.createInvoice({
      usdAmountInCents: input.amountCents,
      productTitle: input.description,
      extraData: extraData,
      assetId: DEFAULT_ASSET_ID
    });

    console.log(`💳 [Convex] Omypayments invoice created: ${invoiceResponse.id}`);
    console.log(`💳 [Convex] Full invoice response:`, JSON.stringify(invoiceResponse, null, 2));

    // Store the payment record in Convex with PENDING status
    const paymentId = await convexPaymentStore.addPayment({
      serviceReferenceId: input.serviceReferenceId,
      omypaymentsInvoiceId: invoiceResponse.id,
      amountCents: input.amountCents,
      status: 'PENDING_USER_PAYMENT',
      description: input.description
    });

    console.log(`💳 [Convex] Payment record stored in database:`);
    console.log(`  - Payment ID: ${paymentId}`);
    console.log(`  - Service Reference ID: ${input.serviceReferenceId}`);
    console.log(`  - Omypayments Invoice ID: ${invoiceResponse.id}`);
    console.log(`  - Amount: ${input.amountCents} cents`);
    console.log(`  - Status: PENDING_USER_PAYMENT`);

    // Start workflow tracking if connectionId is provided
    if (connectionId) {
      try {
        await convexWorkflowTracker.startWorkflow(
          input.serviceReferenceId,
          connectionId,
          input.amountCents,
          input.description
        );

        // Update workflow with payment info
        await convexWorkflowTracker.updateWorkflowPayment(
          input.serviceReferenceId,
          invoiceResponse.id,
          invoiceResponse.paymentPageLink
        );

        console.log(`🔄 [Convex] Workflow tracking initiated for serviceReferenceId: ${input.serviceReferenceId}`);
      } catch (workflowError) {
        console.error('⚠️ [Convex] Failed to start workflow tracking (payment still created):', workflowError);
        // Continue anyway - payment is the primary function
      }
    }

    // Return successful response
    return {
      omypaymentsPaymentLink: invoiceResponse.paymentPageLink,
      status: 'PAYMENT_PENDING_USER_ACTION',
      serviceReferenceId: input.serviceReferenceId,
      omypaymentsInvoiceId: invoiceResponse.id
    };
  } catch (error) {
    console.error('❌ [Convex] Error initiating payment:', error);
    
    // Return error response with required fields
    // Note: We need to provide a dummy invoice ID for schema compliance
    const errorInvoiceId = `error_${Date.now()}`;
    
    return {
      omypaymentsPaymentLink: '',
      status: 'ERROR_CREATING_INVOICE',
      serviceReferenceId: input.serviceReferenceId,
      omypaymentsInvoiceId: errorInvoiceId
    };
  }
} 