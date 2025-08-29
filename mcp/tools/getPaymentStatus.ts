import { z } from 'zod';
import { convexPaymentStore } from '../../lib/convexClient';

// Input schema based on FR-V2.2.7
export const GetPaymentStatusInputSchema = z.object({
  serviceReferenceId: z.string().describe('Unique identifier for the service (e.g., image generation task ID)')
});

// Output schema based on FR-V2.2.8
export const GetPaymentStatusOutputSchema = z.object({
  status: z.enum(['PENDING_USER_PAYMENT', 'PAID', 'FAILED', 'UNKNOWN']).describe('Current payment status for the serviceReferenceId'),
  serviceReferenceId: z.string().describe('The serviceReferenceId passed in the request')
});

export type GetPaymentStatusInput = z.infer<typeof GetPaymentStatusInputSchema>;
export type GetPaymentStatusOutput = z.infer<typeof GetPaymentStatusOutputSchema>;

export async function handleGetPaymentStatus(
  input: GetPaymentStatusInput
): Promise<GetPaymentStatusOutput> {
  try {
    console.log(`💳 [Convex] Checking payment status for service: ${input.serviceReferenceId}`);
    
    // Look up the payment record in Convex database (single source of truth)
    const paymentRecord = await convexPaymentStore.getPayment(input.serviceReferenceId);
    
    if (paymentRecord) {
      console.log(`💳 [Convex] Payment status found: ${paymentRecord.status} for serviceReferenceId: ${input.serviceReferenceId}`);
      return {
        status: paymentRecord.status,
        serviceReferenceId: input.serviceReferenceId
      };
    } else {
      console.log(`💳 [Convex] No payment record found for service: ${input.serviceReferenceId}`);
      return {
        status: 'UNKNOWN',
        serviceReferenceId: input.serviceReferenceId
      };
    }
  } catch (error) {
    console.error(`💳 [Convex] Error checking payment status for ${input.serviceReferenceId}:`, error);
    return {
      status: 'UNKNOWN',
      serviceReferenceId: input.serviceReferenceId
    };
  }
} 