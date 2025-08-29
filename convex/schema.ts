import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Replace PaymentStore file-based storage
  payments: defineTable({
    serviceReferenceId: v.string(),
    omypaymentsInvoiceId: v.string(),
    amountCents: v.number(),
    status: v.union(
      v.literal("PENDING_USER_PAYMENT"), 
      v.literal("PAID"), 
      v.literal("FAILED")
    ),
    description: v.string(),
    createdAt: v.number(), // Unix timestamp
    updatedAt: v.number(), // Unix timestamp
  })
    .index("by_service_ref", ["serviceReferenceId"])
    .index("by_invoice_id", ["omypaymentsInvoiceId"])
    .index("by_status", ["status"])
    .index("by_created_at", ["createdAt"]),

  // New: Image Generation Jobs for Async Processing
  imageGenerationJobs: defineTable({
    jobId: v.string(), // Unique job identifier (UUID)
    serviceReferenceId: v.string(), // Links to payment/workflow
    prompt: v.string(), // The image generation prompt
    status: v.union(
      v.literal("PENDING"),     // Job created, waiting for processor
      v.literal("PROCESSING"),  // Currently generating image
      v.literal("COMPLETED"),   // Successfully generated and uploaded
      v.literal("FAILED")       // Generation or upload failed
    ),
    // Results (populated when completed)
    imageUrl: v.optional(v.string()), // Final ImageKit URL
    errorMessage: v.optional(v.string()), // Error details if failed
    
    // Processing metadata
    startedAt: v.optional(v.number()), // When processing actually began
    completedAt: v.optional(v.number()), // When job finished (success or failure)
    processingDurationMs: v.optional(v.number()), // How long it took
    
    // Retry handling
    attemptCount: v.number(), // How many times we've tried this job
    maxAttempts: v.number(), // Maximum retry attempts allowed
    
    // Timestamps
    createdAt: v.number(), // When job was created
    updatedAt: v.number(), // Last status update
  })
    .index("by_job_id", ["jobId"])
    .index("by_service_ref", ["serviceReferenceId"])
    .index("by_status", ["status"])
    .index("by_created_at", ["createdAt"])
    .index("by_updated_at", ["updatedAt"]),

  // Replace WorkflowTracker MCP connections
  mcpConnections: defineTable({
    connectionId: v.string(),
    hostName: v.string(),
    agentType: v.optional(v.string()),
    capabilities: v.optional(v.array(v.string())),
    connectedAt: v.number(),
    lastActivity: v.number(),
    status: v.union(v.literal("connected"), v.literal("disconnected")),
    toolsUsed: v.array(v.string()),
    totalRequests: v.number(),
    userAgent: v.optional(v.string()),
  })
    .index("by_connection_id", ["connectionId"])
    .index("by_status", ["status"])
    .index("by_last_activity", ["lastActivity"]),

  // Replace WorkflowTracker workflows
  workflows: defineTable({
    workflowId: v.string(), // This is the serviceReferenceId
    connectionId: v.string(),
    workflowType: v.literal("image_generation_with_payment"),
    status: v.union(
      v.literal("payment_pending"),
      v.literal("payment_confirmed"), 
      v.literal("image_generating"),
      v.literal("completed"),
      v.literal("failed")
    ),
    currentPhase: v.string(),
    jobStatus: v.string(), // The detailed job status like 'TASK_REQUESTED', 'PAID', etc.
    
    // Payment details
    amountCents: v.number(),
    description: v.string(),
    omypaymentsInvoiceId: v.optional(v.string()),
    paymentLink: v.optional(v.string()),
    
    // Image details
    imagePrompt: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    
    // Timestamps
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_workflow_id", ["workflowId"])
    .index("by_connection_id", ["connectionId"])
    .index("by_status", ["status"])
    .index("by_created_at", ["createdAt"])
    .index("by_job_status", ["jobStatus"]),

  // Replace WorkflowTracker workflow steps
  workflowSteps: defineTable({
    workflowId: v.string(),
    stepId: v.string(),
    stepType: v.union(
      v.literal("payment_initiation"),
      v.literal("payment_confirmation"),
      v.literal("image_generation"),
      v.literal("workflow_complete")
    ),
    timestamp: v.number(),
    details: v.any(), // JSON object with step-specific details
    status: v.union(
      v.literal("pending"),
      v.literal("completed"),
      v.literal("failed")
    ),
  })
    .index("by_workflow_id", ["workflowId"])
    .index("by_timestamp", ["timestamp"]),

  // Replace WorkflowTracker status history
  statusHistory: defineTable({
    workflowId: v.string(),
    fromStatus: v.optional(v.string()),
    toStatus: v.string(),
    timestamp: v.number(),
    metadata: v.optional(v.any()), // JSON object with additional context
  })
    .index("by_workflow_id", ["workflowId"])
    .index("by_timestamp", ["timestamp"])
    .index("by_to_status", ["toStatus"]),
}); 