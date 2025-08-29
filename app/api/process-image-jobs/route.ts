import { NextResponse } from 'next/server';
import { convex } from '../../../lib/convexClient';
import { convexWorkflowTracker } from '../../../lib/convexClient';
import { api } from '../../../convex/_generated/api';
import { generateImage } from '../../../lib/imageService';

export async function POST() {
  console.log('🎨 [Job Processor] Starting image generation job processing...');
  
  try {
    // Step 1: Get pending jobs from the queue
    const pendingJobs = await convex.query(api.imageJobs.getPendingJobs, { limit: 5 });
    
    if (!pendingJobs || pendingJobs.length === 0) {
      console.log('🎨 [Job Processor] No pending jobs found');
      return NextResponse.json({
        success: true,
        message: 'No pending jobs to process',
        processedJobs: 0,
        totalPending: 0
      });
    }
    
    console.log(`🎨 [Job Processor] Found ${pendingJobs.length} pending jobs`);
    
    const results = [];
    let processedCount = 0;
    let failedCount = 0;
    
    // Step 2: Process each job
    for (const job of pendingJobs) {
      try {
        console.log(`🎨 [Job Processor] Processing job: ${job.jobId}`);
        console.log(`🎨 [Job Processor] Service Ref: ${job.serviceReferenceId}`);
        console.log(`🎨 [Job Processor] Prompt: ${job.prompt.substring(0, 100)}...`);
        
        // Step 2a: Mark job as processing
        const startSuccess = await convex.mutation(api.imageJobs.startJobProcessing, {
          jobId: job.jobId
        });
        
        if (!startSuccess) {
          console.error(`❌ [Job Processor] Failed to mark job as processing: ${job.jobId}`);
          continue;
        }
        
        console.log(`🔄 [Job Processor] Job marked as PROCESSING: ${job.jobId}`);
        
        // Step 2b: Generate the image (this is the long-running part!)
        console.log(`🎨 [Job Processor] Starting image generation for: ${job.jobId}`);
        const startTime = Date.now();
        
        const imageUrl = await generateImage(job.prompt);
        
        const processingTime = Date.now() - startTime;
        console.log(`✅ [Job Processor] Image generated successfully in ${processingTime}ms: ${job.jobId}`);
        console.log(`🔗 [Job Processor] Image URL: ${imageUrl}`);
        
        // Step 2c: Mark job as completed in imageJobs table
        const completeSuccess = await convex.mutation(api.imageJobs.completeJob, {
          jobId: job.jobId,
          imageUrl: imageUrl
        });
        
        if (completeSuccess) {
          console.log(`🎉 [Job Processor] Job completed successfully: ${job.jobId}`);
          
          // Step 2d: **FIX** - Update workflow status using serviceReferenceId
          try {
            console.log(`🏁 [Job Processor] Updating workflow completion for: ${job.serviceReferenceId}`);
            await convexWorkflowTracker.completeWorkflow(job.serviceReferenceId, imageUrl);
            console.log(`✅ [Job Processor] Workflow completed successfully: ${job.serviceReferenceId}`);
          } catch (workflowError) {
            console.error(`⚠️ [Job Processor] Failed to update workflow status (non-critical):`, workflowError);
            // Don't fail the job if workflow update fails - the image was generated successfully
          }
          
          processedCount++;
          
          results.push({
            jobId: job.jobId,
            status: 'completed',
            imageUrl: imageUrl,
            processingTimeMs: processingTime
          });
        } else {
          console.error(`❌ [Job Processor] Failed to mark job as completed: ${job.jobId}`);
          failedCount++;
        }
        
      } catch (error) {
        console.error(`❌ [Job Processor] Error processing job ${job.jobId}:`, error);
        
        // Mark job as failed
        const errorMessage = error instanceof Error ? error.message : 'Unknown processing error';
        
        await convex.mutation(api.imageJobs.failJob, {
          jobId: job.jobId,
          errorMessage: errorMessage
        });
        
        failedCount++;
        
        results.push({
          jobId: job.jobId,
          status: 'failed',
          error: errorMessage
        });
      }
    }
    
    // Step 3: Return processing summary
    console.log(`🎨 [Job Processor] Processing complete! Processed: ${processedCount}, Failed: ${failedCount}`);
    
    return NextResponse.json({
      success: true,
      message: `Processed ${processedCount} jobs, ${failedCount} failed`,
      processedJobs: processedCount,
      failedJobs: failedCount,
      totalProcessed: pendingJobs.length,
      results: results
    });
    
  } catch (error) {
    console.error('❌ [Job Processor] Fatal error during job processing:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      processedJobs: 0,
      failedJobs: 0
    }, { status: 500 });
  }
}

// GET endpoint for job queue status (useful for monitoring)
export async function GET() {
  try {
    console.log('📊 [Job Processor] Getting job queue status...');
    
    const stats = await convex.query(api.imageJobs.getJobStats, {});
    
    console.log('📊 [Job Processor] Queue stats:', stats);
    
    return NextResponse.json({
      success: true,
      queueStats: stats || { pending: 0, processing: 0, completed: 0, failed: 0 },
      message: `Queue has ${stats?.pending || 0} pending, ${stats?.processing || 0} processing, ${stats?.completed || 0} completed, ${stats?.failed || 0} failed jobs`
    });
    
  } catch (error) {
    console.error('❌ [Job Processor] Error getting queue stats:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
} 