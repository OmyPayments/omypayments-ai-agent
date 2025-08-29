import { z } from 'zod';
import { handleGetPaymentStatus } from './getPaymentStatus';
import { convex } from '../../lib/convexClient';
import { api } from '../../convex/_generated/api';
import { randomUUID } from 'crypto';
import { getBaseUrl } from '../../lib/utils';

// Placeholder image URL for when payment is not confirmed or generation fails
const PLACEHOLDER_IMAGE_URL = "https://placehold.co/1024x1024/EAEAEA/999999/jpeg?text=Payment+Required";

// Reliable auto-trigger function for production use
async function triggerBackgroundProcessingReliable(): Promise<void> {
  // Use queueMicrotask to ensure this runs after the main response is sent
  queueMicrotask(async () => {
    try {
      console.log('🚀 [Auto-Trigger] Starting reliable background processing trigger...');
      
      // **FIX**: Use dynamic URL instead of hardcoded one
      const baseUrl = getBaseUrl();
      const processingUrl = `${baseUrl}/api/process-image-jobs`;
      
      console.log(`🔄 [Auto-Trigger] Dynamic base URL: ${baseUrl}`);
      console.log(`🔄 [Auto-Trigger] Triggering: ${processingUrl}`);
      
      // **FIX**: Add multiple attempts with different timeouts
      const attempts = [
        { timeout: 10000, description: 'Quick attempt' },
        { timeout: 25000, description: 'Extended attempt' }
      ];
      
      let success = false;
      
      for (let i = 0; i < attempts.length && !success; i++) {
        const attempt = attempts[i];
        
        try {
          console.log(`🔄 [Auto-Trigger] ${attempt.description} (${attempt.timeout}ms timeout)...`);
          
          // Make the trigger call with robust error handling
          const response = await fetch(processingUrl, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'User-Agent': 'FluxoV3-AutoTrigger-Fixed',
              'X-Trigger-Source': 'job-creation',
              'X-Attempt': String(i + 1)
            },
            signal: AbortSignal.timeout(attempt.timeout)
          });
          
          if (response.ok) {
            const result = await response.json();
            console.log(`✅ [Auto-Trigger] Background processing triggered successfully on attempt ${i + 1}`);
            console.log(`📊 [Auto-Trigger] Processed: ${result.processedJobs} jobs`);
            success = true;
          } else {
            console.log(`⚠️ [Auto-Trigger] Attempt ${i + 1} failed: ${response.status} ${response.statusText}`);
            
            // If this is not the last attempt, continue to next
            if (i < attempts.length - 1) {
              console.log(`🔄 [Auto-Trigger] Trying next attempt...`);
              continue;
            }
          }
        } catch (attemptError) {
          console.log(`⚠️ [Auto-Trigger] Attempt ${i + 1} error: ${attemptError instanceof Error ? attemptError.message : String(attemptError)}`);
          
          // If this is not the last attempt, continue to next
          if (i < attempts.length - 1) {
            console.log(`🔄 [Auto-Trigger] Trying next attempt...`);
            continue;
          }
        }
      }
      
      if (!success) {
        console.log(`⚠️ [Auto-Trigger] All attempts failed - jobs can still be processed manually`);
      }
      
    } catch (error) {
      console.log(`⚠️ [Auto-Trigger] Critical error (non-critical):`, error instanceof Error ? error.message : String(error));
      // Auto-trigger failure is non-critical - jobs can still be processed manually if needed
    }
  });
  
  console.log('⚡ [Auto-Trigger] Scheduled reliable background trigger with dynamic URL');
}

// Input schema for the generate_image_after_payment tool
export const generateImageAfterPaymentInputSchema = z.object({
  prompt: z.string().describe('The prompt to generate an image for'),
  paymentConfirmationReference: z.string().describe('Reference ID of the confirmed payment'),
});

// Define the input type from the schema
type GenerateImageInput = z.infer<typeof generateImageAfterPaymentInputSchema>;

// Output schema for the generate_image_after_payment tool - ASYNC APPROACH
export const generateImageAfterPaymentOutputSchema = z.object({
  // Job tracking fields
  jobId: z.string().describe('Unique identifier for this image generation job'),
  status: z.enum([
    'IMAGE_GENERATION_STARTED',       // Job created and will be processed automatically
    'IMAGE_GENERATION_FAILED',        // Job creation failed
    'PAYMENT_NOT_CONFIRMED'           // Payment check failed
  ]).describe('Status of the image generation process'),
  
  // Async-specific fields
  imageUrl: z.string().describe('Empty initially - use get_image_generation_status to check when ready'),
  message: z.string().optional().describe('Human-readable status message'),
  estimatedCompletionTime: z.string().optional().describe('Estimated time until completion'),
});

// Tool implementation with async job creation + reliable auto-trigger
export const generateImageAfterPayment = {
  parameters: generateImageAfterPaymentInputSchema,
  returns: generateImageAfterPaymentOutputSchema,
  execute: async (input: GenerateImageInput) => {
    console.log(`🎨 [Async] Received image generation request for prompt: ${input.prompt}`);
    console.log(`🎨 [Async] Payment reference: ${input.paymentConfirmationReference}`);
    
    // Step 1: Check payment status using internal payment verification
    console.log(`💳 [Async] Checking payment status for: ${input.paymentConfirmationReference}`);
    const paymentStatusResponse = await handleGetPaymentStatus({ 
      serviceReferenceId: input.paymentConfirmationReference 
    });
    const paymentStatus = paymentStatusResponse.status;
    
    // Only proceed with job creation if payment is confirmed
    if (paymentStatus !== 'PAID') {
      console.log(`❌ [Async] Payment not confirmed for reference: ${input.paymentConfirmationReference}, status: ${paymentStatus}`);
      return {
        jobId: `no_payment_${Date.now()}`, // Dummy job ID for schema compliance
        status: 'PAYMENT_NOT_CONFIRMED' as const,
        imageUrl: PLACEHOLDER_IMAGE_URL,
        message: `Payment not confirmed. Status: ${paymentStatus}`,
      };
    }
    
    // Step 2: Payment is confirmed, create async image generation job
    try {
      console.log(`✅ [Async] Payment confirmed! Creating image generation job...`);
      
      // Generate unique job ID
      const jobId = `img_${Date.now()}_${randomUUID().slice(0, 8)}`;
      
      // Create job in Convex database
      const jobDbId = await convex.mutation(api.imageJobs.createImageJob, {
        jobId: jobId,
        serviceReferenceId: input.paymentConfirmationReference,
        prompt: input.prompt,
        maxAttempts: 3, // Allow up to 3 retry attempts
      });
      
      console.log(`🎨 [Async] Image generation job created successfully!`);
      console.log(`🎨 [Async] Job ID: ${jobId}`);
      console.log(`🎨 [Async] Job Database ID: ${jobDbId}`);
      
      // Step 3: Trigger automatic background processing (non-blocking, reliable)
      await triggerBackgroundProcessingReliable();
      
      // Return successful job creation response
      return {
        jobId: jobId,
        status: 'IMAGE_GENERATION_STARTED' as const,
        imageUrl: '', // Empty - image not ready yet
        estimatedCompletionTime: '30-60 seconds',
        message: `Image generation job created and processing started automatically! Job ID: ${jobId}. Use 'get_image_generation_status' tool to check progress.`,
      };
      
    } catch (error) {
      console.error('❌ [Async] Error creating image generation job:', error);
      
      // Return error response
      return {
        jobId: `error_${Date.now()}`, // Error job ID for tracking
        status: 'IMAGE_GENERATION_FAILED' as const,
        imageUrl: "https://placehold.co/1024x1024/FF6B6B/FFFFFF/jpeg?text=Job+Creation+Failed",
        message: `Failed to create image generation job: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
}; 