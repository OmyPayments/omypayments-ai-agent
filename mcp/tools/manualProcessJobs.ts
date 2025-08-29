import { z } from 'zod';
import { getBaseUrl } from '../../lib/utils';

// Input schema for manual job processing
export const manualProcessJobsInputSchema = z.object({
  force: z.boolean().optional().default(false).describe('Whether to force processing even if no pending jobs are visible'),
});

// Output schema for manual job processing
export const manualProcessJobsOutputSchema = z.object({
  success: z.boolean().describe('Whether the manual processing trigger was successful'),
  message: z.string().describe('Human-readable status message'),
  processedJobs: z.number().describe('Number of jobs that were processed'),
  failedJobs: z.number().describe('Number of jobs that failed processing'),
  queueStatus: z.object({
    pending: z.number(),
    processing: z.number(),
    completed: z.number(),
    failed: z.number(),
  }).optional().describe('Current queue status after processing'),
});

export type ManualProcessJobsInput = z.infer<typeof manualProcessJobsInputSchema>;
export type ManualProcessJobsOutput = z.infer<typeof manualProcessJobsOutputSchema>;

// Manual job processing tool implementation
export const manualProcessJobs = {
  parameters: manualProcessJobsInputSchema,
  returns: manualProcessJobsOutputSchema,
  execute: async (input: ManualProcessJobsInput): Promise<ManualProcessJobsOutput> => {
    try {
      console.log('🔧 [Manual] Manual job processing requested');
      
      // Get the correct processing URL dynamically
      const baseUrl = getBaseUrl();
      const processingUrl = `${baseUrl}/api/process-image-jobs`;
      
      console.log(`🔧 [Manual] Processing URL: ${processingUrl}`);
      console.log(`🔧 [Manual] Force mode: ${input.force}`);
      
      // First, check queue status
      const statusResponse = await fetch(processingUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'FluxoV3-Manual-Trigger',
          'X-Trigger-Source': 'manual-processing'
        },
        signal: AbortSignal.timeout(30000) // 30 second timeout
      });
      
      let queueStatus = { pending: 0, processing: 0, completed: 0, failed: 0 };
      
      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        queueStatus = statusData.queueStats || queueStatus;
        console.log(`🔧 [Manual] Current queue status:`, queueStatus);
      } else {
        console.log(`⚠️ [Manual] Could not get queue status: ${statusResponse.status}`);
      }
      
      // Check if we should process
      if (!input.force && queueStatus.pending === 0) {
        return {
          success: true,
          message: 'No pending jobs to process. Use force=true to trigger processing anyway.',
          processedJobs: 0,
          failedJobs: 0,
          queueStatus
        };
      }
      
      // Trigger manual processing
      console.log(`🔧 [Manual] Triggering manual job processing...`);
      
      const processingResponse = await fetch(processingUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'FluxoV3-Manual-Trigger',
          'X-Trigger-Source': 'manual-processing',
          'X-Manual-Force': String(input.force)
        },
        signal: AbortSignal.timeout(60000) // 60 second timeout for processing
      });
      
      if (processingResponse.ok) {
        const result = await processingResponse.json();
        
        console.log(`✅ [Manual] Manual processing completed successfully`);
        console.log(`📊 [Manual] Processed: ${result.processedJobs}, Failed: ${result.failedJobs}`);
        
        return {
          success: true,
          message: `Manual processing completed. Processed ${result.processedJobs} jobs, ${result.failedJobs} failed.`,
          processedJobs: result.processedJobs || 0,
          failedJobs: result.failedJobs || 0,
          queueStatus: queueStatus
        };
      } else {
        const errorText = await processingResponse.text().catch(() => 'Unknown error');
        console.error(`❌ [Manual] Manual processing failed: ${processingResponse.status} ${processingResponse.statusText}`);
        
        return {
          success: false,
          message: `Manual processing failed: ${processingResponse.status} ${processingResponse.statusText}. ${errorText}`,
          processedJobs: 0,
          failedJobs: 0,
          queueStatus: queueStatus
        };
      }
    } catch (error) {
      console.error('❌ [Manual] Error during manual job processing:', error);
      
      return {
        success: false,
        message: `Manual processing error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        processedJobs: 0,
        failedJobs: 0
      };
    }
  },
}; 