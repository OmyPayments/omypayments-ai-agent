import { z } from 'zod';
import { convex } from '../../lib/convexClient';
import { api } from '../../convex/_generated/api';

// Input schema for the get_image_generation_status tool
export const getImageGenerationStatusInputSchema = z.object({
  // Primary lookup method - by job ID
  jobId: z.string().optional().describe('Unique job identifier returned from generate_image_after_payment'),
  
  // Alternative lookup method - by service reference (payment confirmation reference)
  serviceReferenceId: z.string().optional().describe('Service reference ID (payment confirmation reference) as alternative lookup'),
}).refine(
  (data) => data.jobId || data.serviceReferenceId,
  {
    message: "Either jobId or serviceReferenceId must be provided",
    path: ["jobId"]
  }
);

// Define the input type from the schema
type GetImageGenerationStatusInput = z.infer<typeof getImageGenerationStatusInputSchema>;

// Output schema for the get_image_generation_status tool
export const getImageGenerationStatusOutputSchema = z.object({
  // Job identification
  jobId: z.string().describe('The job identifier'),
  serviceReferenceId: z.string().describe('The associated service reference ID'),
  
  // Current status
  status: z.enum([
    'PENDING',       // Job created, waiting for processor
    'PROCESSING',    // Currently generating image
    'COMPLETED',     // Successfully generated and uploaded
    'FAILED',        // Generation or upload failed
    'NOT_FOUND'      // Job doesn't exist
  ]).describe('Current status of the image generation job'),
  
  // Results (when available)
  imageUrl: z.string().optional().describe('Final image URL (only available when status is COMPLETED)'),
  errorMessage: z.string().optional().describe('Error details (only available when status is FAILED)'),
  
  // Progress information
  prompt: z.string().optional().describe('The original image generation prompt'),
  processingTimeMs: z.number().optional().describe('How long the job has been processing (milliseconds)'),
  estimatedCompletionTime: z.string().optional().describe('Estimated time until completion'),
  
  // Metadata
  attemptCount: z.number().optional().describe('Number of processing attempts made'),
  maxAttempts: z.number().optional().describe('Maximum retry attempts allowed'),
  createdAt: z.number().optional().describe('When the job was created (Unix timestamp)'),
  message: z.string().describe('Human-readable status message'),
});

// Tool implementation for checking image generation status
export const getImageGenerationStatus = {
  parameters: getImageGenerationStatusInputSchema,
  returns: getImageGenerationStatusOutputSchema,
  execute: async (input: GetImageGenerationStatusInput) => {
    console.log(`🔍 [Status Check] Checking image generation status...`);
    console.log(`🔍 [Status Check] Job ID: ${input.jobId || 'not provided'}`);
    console.log(`🔍 [Status Check] Service Ref: ${input.serviceReferenceId || 'not provided'}`);
    
    try {
      // Try to find job by jobId first, then by serviceReferenceId
      let jobData = null;
      
      if (input.jobId) {
        console.log(`🔍 [Status Check] Looking up by job ID: ${input.jobId}`);
        jobData = await convex.query(api.imageJobs.getJobStatus, {
          jobId: input.jobId
        });
      } else if (input.serviceReferenceId) {
        console.log(`🔍 [Status Check] Looking up by service reference: ${input.serviceReferenceId}`);
        jobData = await convex.query(api.imageJobs.getJobByServiceRef, {
          serviceReferenceId: input.serviceReferenceId
        });
      }
      
      // Job not found
      if (!jobData) {
        console.log(`❌ [Status Check] Job not found`);
        return {
          jobId: input.jobId || 'unknown',
          serviceReferenceId: input.serviceReferenceId || 'unknown',
          status: 'NOT_FOUND' as const,
          message: 'Image generation job not found. Please check your job ID or service reference ID.',
        };
      }
      
      console.log(`✅ [Status Check] Job found! Status: ${jobData.status}`);
      
      // Build response based on job status
      const response = {
        jobId: jobData.jobId,
        serviceReferenceId: jobData.serviceReferenceId,
        status: jobData.status,
        prompt: jobData.prompt,
        attemptCount: jobData.attemptCount,
        maxAttempts: jobData.maxAttempts,
        createdAt: jobData.createdAt,
        processingTimeMs: jobData.processingTimeMs,
        imageUrl: undefined as string | undefined,
        errorMessage: undefined as string | undefined,
        estimatedCompletionTime: undefined as string | undefined,
        message: '',
      };
      
      // Customize response based on status
      switch (jobData.status) {
        case 'PENDING':
          response.message = `Image generation job is queued and waiting to be processed. Created ${formatTimestamp(jobData.createdAt)}.`;
          response.estimatedCompletionTime = '30-60 seconds';
          break;
          
        case 'PROCESSING':
          const processingTime = jobData.processingTimeMs || 0;
          const processingSeconds = Math.round(processingTime / 1000);
          response.message = `Image generation is currently in progress (${processingSeconds}s elapsed). This usually takes 30-60 seconds.`;
          response.estimatedCompletionTime = `${Math.max(0, 45 - processingSeconds)} seconds remaining`;
          break;
          
        case 'COMPLETED':
          response.imageUrl = jobData.imageUrl;
          response.message = `✅ Image generation completed successfully! Processing took ${Math.round((jobData.processingTimeMs || 0) / 1000)}s.`;
          break;
          
        case 'FAILED':
          response.errorMessage = jobData.errorMessage;
          const canRetry = jobData.attemptCount < jobData.maxAttempts;
          response.message = `❌ Image generation failed: ${jobData.errorMessage}. ${canRetry ? 'Retries may be attempted.' : 'Maximum retry attempts reached.'}`;
          break;
          
        default:
          response.message = `Unknown status: ${jobData.status}`;
      }
      
      console.log(`🔍 [Status Check] Returning status: ${response.status} - ${response.message}`);
      return response;
      
    } catch (error) {
      console.error('❌ [Status Check] Error checking job status:', error);
      
      return {
        jobId: input.jobId || 'error',
        serviceReferenceId: input.serviceReferenceId || 'error',
        status: 'FAILED' as const,
        message: `Error checking job status: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};

// Helper function to format timestamps in a human-readable way
function formatTimestamp(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.round(diff / 1000);
  
  if (seconds < 60) {
    return `${seconds} seconds ago`;
  } else if (seconds < 3600) {
    const minutes = Math.round(seconds / 60);
    return `${minutes} minutes ago`;
  } else {
    const hours = Math.round(seconds / 3600);
    return `${hours} hours ago`;
  }
} 