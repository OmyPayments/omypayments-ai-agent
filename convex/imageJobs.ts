import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// === JOB CREATION ===

export const createImageJob = mutation({
  args: {
    jobId: v.string(),
    serviceReferenceId: v.string(),
    prompt: v.string(),
    maxAttempts: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // Check if job already exists
    const existing = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .unique();

    if (existing) {
      console.warn(`Image generation job already exists: ${args.jobId}`);
      return existing._id;
    }

    // Create new job
    const jobDbId = await ctx.db.insert("imageGenerationJobs", {
      jobId: args.jobId,
      serviceReferenceId: args.serviceReferenceId,
      prompt: args.prompt,
      status: "PENDING",
      attemptCount: 0,
      maxAttempts: args.maxAttempts || 3, // Default to 3 retry attempts
      createdAt: now,
      updatedAt: now,
    });

    console.log(`🎨 [Image Job] Created job: ${args.jobId} for service: ${args.serviceReferenceId}`);
    return jobDbId;
  },
});

// === JOB STATUS QUERIES ===

export const getJobStatus = query({
  args: { jobId: v.string() },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .unique();

    if (!job) {
      return null;
    }

    // Calculate processing time if applicable
    let processingTimeMs = undefined;
    if (job.startedAt && job.completedAt) {
      processingTimeMs = job.completedAt - job.startedAt;
    } else if (job.startedAt) {
      processingTimeMs = Date.now() - job.startedAt;
    }

    return {
      jobId: job.jobId,
      serviceReferenceId: job.serviceReferenceId,
      prompt: job.prompt,
      status: job.status,
      imageUrl: job.imageUrl,
      errorMessage: job.errorMessage,
      attemptCount: job.attemptCount,
      maxAttempts: job.maxAttempts,
      processingTimeMs,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    };
  },
});

export const getJobByServiceRef = query({
  args: { serviceReferenceId: v.string() },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_service_ref", (q) => q.eq("serviceReferenceId", args.serviceReferenceId))
      .order("desc") // Get most recent job for this service
      .first();

    if (!job) {
      return null;
    }

    // Calculate processing time if applicable
    let processingTimeMs = undefined;
    if (job.startedAt && job.completedAt) {
      processingTimeMs = job.completedAt - job.startedAt;
    } else if (job.startedAt) {
      processingTimeMs = Date.now() - job.startedAt;
    }

    return {
      jobId: job.jobId,
      serviceReferenceId: job.serviceReferenceId,
      prompt: job.prompt,
      status: job.status,
      imageUrl: job.imageUrl,
      errorMessage: job.errorMessage,
      attemptCount: job.attemptCount,
      maxAttempts: job.maxAttempts,
      processingTimeMs,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    };
  },
});

// === JOB STATUS UPDATES ===

export const startJobProcessing = mutation({
  args: { jobId: v.string() },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .unique();

    if (!job) {
      console.error(`Job not found: ${args.jobId}`);
      return false;
    }

    const now = Date.now();
    await ctx.db.patch(job._id, {
      status: "PROCESSING",
      startedAt: now,
      updatedAt: now,
      attemptCount: job.attemptCount + 1,
    });

    console.log(`🎨 [Image Job] Started processing: ${args.jobId} (attempt ${job.attemptCount + 1})`);
    return true;
  },
});

export const completeJob = mutation({
  args: {
    jobId: v.string(),
    imageUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .unique();

    if (!job) {
      console.error(`Job not found: ${args.jobId}`);
      return false;
    }

    const now = Date.now();
    const processingDuration = job.startedAt ? now - job.startedAt : undefined;

    await ctx.db.patch(job._id, {
      status: "COMPLETED",
      imageUrl: args.imageUrl,
      completedAt: now,
      updatedAt: now,
      processingDurationMs: processingDuration,
    });

    console.log(`✅ [Image Job] Completed: ${args.jobId} in ${processingDuration}ms`);
    return true;
  },
});

export const failJob = mutation({
  args: {
    jobId: v.string(),
    errorMessage: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .unique();

    if (!job) {
      console.error(`Job not found: ${args.jobId}`);
      return false;
    }

    const now = Date.now();
    const processingDuration = job.startedAt ? now - job.startedAt : undefined;

    await ctx.db.patch(job._id, {
      status: "FAILED",
      errorMessage: args.errorMessage,
      completedAt: now,
      updatedAt: now,
      processingDurationMs: processingDuration,
    });

    console.log(`❌ [Image Job] Failed: ${args.jobId} - ${args.errorMessage}`);
    return true;
  },
});

// === JOB QUEUE MANAGEMENT ===

export const getPendingJobs = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit || 10;
    
    const jobs = await ctx.db
      .query("imageGenerationJobs")
      .withIndex("by_status", (q) => q.eq("status", "PENDING"))
      .order("asc") // Process oldest jobs first (FIFO)
      .take(limit);

    return jobs.map(job => ({
      jobId: job.jobId,
      serviceReferenceId: job.serviceReferenceId,
      prompt: job.prompt,
      attemptCount: job.attemptCount,
      maxAttempts: job.maxAttempts,
      createdAt: job.createdAt,
    }));
  },
});

export const getJobStats = query({
  args: {},
  handler: async (ctx) => {
    const [pending, processing, completed, failed] = await Promise.all([
      ctx.db.query("imageGenerationJobs").withIndex("by_status", q => q.eq("status", "PENDING")).collect(),
      ctx.db.query("imageGenerationJobs").withIndex("by_status", q => q.eq("status", "PROCESSING")).collect(),
      ctx.db.query("imageGenerationJobs").withIndex("by_status", q => q.eq("status", "COMPLETED")).collect(),
      ctx.db.query("imageGenerationJobs").withIndex("by_status", q => q.eq("status", "FAILED")).collect(),
    ]);

    // Calculate average processing time for completed jobs
    const completedWithTimes = completed.filter(job => job.processingDurationMs);
    const avgProcessingTime = completedWithTimes.length > 0 
      ? completedWithTimes.reduce((sum, job) => sum + (job.processingDurationMs || 0), 0) / completedWithTimes.length
      : 0;

    return {
      pending: pending.length,
      processing: processing.length,
      completed: completed.length,
      failed: failed.length,
      total: pending.length + processing.length + completed.length + failed.length,
      avgProcessingTimeMs: Math.round(avgProcessingTime),
      lastUpdated: Date.now(),
    };
  },
}); 