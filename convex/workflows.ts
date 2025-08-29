import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// === MCP CONNECTION FUNCTIONS ===

export const registerConnection = mutation({
  args: {
    connectionId: v.string(),
    hostName: v.string(),
    agentType: v.optional(v.string()),
    capabilities: v.optional(v.array(v.string())),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // Check if connection already exists
    const existing = await ctx.db
      .query("mcpConnections")
      .withIndex("by_connection_id", (q) => q.eq("connectionId", args.connectionId))
      .unique();

    if (existing) {
      // Update existing connection
      await ctx.db.patch(existing._id, {
        ...args,
        lastActivity: now,
        status: "connected" as const,
        toolsUsed: existing.toolsUsed, // Preserve existing tools
        totalRequests: existing.totalRequests, // Preserve request count
      });
      console.log(`🔄 Updated existing connection: ${args.connectionId}`);
      return existing._id;
    } else {
      // Create new connection
      const connectionId = await ctx.db.insert("mcpConnections", {
        ...args,
        connectedAt: now,
        lastActivity: now,
        status: "connected" as const,
        toolsUsed: [],
        totalRequests: 0,
      });
      console.log(`🆕 Registered new connection: ${args.connectionId}`);
      return connectionId;
    }
  },
});

export const updateConnectionActivity = mutation({
  args: {
    connectionId: v.string(),
    toolUsed: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const connection = await ctx.db
      .query("mcpConnections")
      .withIndex("by_connection_id", (q) => q.eq("connectionId", args.connectionId))
      .unique();

    if (!connection) {
      console.error(`Connection not found: ${args.connectionId}`);
      return false;
    }

    const updates: Partial<typeof connection> = {
      lastActivity: Date.now(),
      totalRequests: connection.totalRequests + 1,
    };

    // Add tool to the list if provided and not already there
    if (args.toolUsed && !connection.toolsUsed.includes(args.toolUsed)) {
      updates.toolsUsed = [...connection.toolsUsed, args.toolUsed];
    }

    await ctx.db.patch(connection._id, updates);
    return true;
  },
});

// === WORKFLOW FUNCTIONS ===

export const startWorkflow = mutation({
  args: {
    workflowId: v.string(),
    connectionId: v.string(),
    amountCents: v.number(),
    description: v.string(),
    imagePrompt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // Check if workflow already exists
    const existing = await ctx.db
      .query("workflows")
      .withIndex("by_workflow_id", (q) => q.eq("workflowId", args.workflowId))
      .unique();

    if (existing) {
      console.warn(`Workflow already exists: ${args.workflowId}`);
      return existing._id;
    }

    // Create new workflow
    const workflowDbId = await ctx.db.insert("workflows", {
      workflowId: args.workflowId,
      connectionId: args.connectionId,
      workflowType: "image_generation_with_payment" as const,
      status: "payment_pending" as const,
      currentPhase: "Payment Initiation",
      jobStatus: "TASK_REQUESTED",
      amountCents: args.amountCents,
      description: args.description,
      imagePrompt: args.imagePrompt,
      createdAt: now,
      updatedAt: now,
    });

    // Record initial status
    await ctx.db.insert("statusHistory", {
      workflowId: args.workflowId,
      fromStatus: undefined,
      toStatus: "TASK_REQUESTED",
      timestamp: now,
      metadata: { connectionId: args.connectionId },
    });

    console.log(`🚀 Started workflow: ${args.workflowId}`);
    return workflowDbId;
  },
});

export const updateWorkflowPayment = mutation({
  args: {
    workflowId: v.string(),
    omypaymentsInvoiceId: v.string(),
    paymentLink: v.string(),
  },
  handler: async (ctx, args) => {
    const workflow = await ctx.db
      .query("workflows")
      .withIndex("by_workflow_id", (q) => q.eq("workflowId", args.workflowId))
      .unique();

    if (!workflow) {
      console.error(`Workflow not found: ${args.workflowId}`);
      return false;
    }

    await ctx.db.patch(workflow._id, {
      omypaymentsInvoiceId: args.omypaymentsInvoiceId,
      paymentLink: args.paymentLink,
      jobStatus: "PENDING_USER_PAYMENT",
      updatedAt: Date.now(),
    });

    // Record status change
    await ctx.db.insert("statusHistory", {
      workflowId: args.workflowId,
      fromStatus: workflow.jobStatus,
      toStatus: "PENDING_USER_PAYMENT",
      timestamp: Date.now(),
    });

    console.log(`💳 Updated payment info for workflow: ${args.workflowId}`);
    return true;
  },
});

export const confirmPayment = mutation({
  args: { workflowId: v.string() },
  handler: async (ctx, args) => {
    const workflow = await ctx.db
      .query("workflows")
      .withIndex("by_workflow_id", (q) => q.eq("workflowId", args.workflowId))
      .unique();

    if (!workflow) {
      console.error(`Workflow not found: ${args.workflowId}`);
      return false;
    }

    await ctx.db.patch(workflow._id, {
      status: "payment_confirmed" as const,
      currentPhase: "Image Generation",
      jobStatus: "PAID",
      updatedAt: Date.now(),
    });

    // Record status change
    await ctx.db.insert("statusHistory", {
      workflowId: args.workflowId,
      fromStatus: workflow.jobStatus,
      toStatus: "PAID",
      timestamp: Date.now(),
    });

    console.log(`✅ Confirmed payment for workflow: ${args.workflowId}`);
    return true;
  },
});

export const startImageGeneration = mutation({
  args: { workflowId: v.string() },
  handler: async (ctx, args) => {
    const workflow = await ctx.db
      .query("workflows")
      .withIndex("by_workflow_id", (q) => q.eq("workflowId", args.workflowId))
      .unique();

    if (!workflow) {
      console.error(`Workflow not found: ${args.workflowId}`);
      return false;
    }

    await ctx.db.patch(workflow._id, {
      status: "image_generating" as const,
      jobStatus: "IMAGE_GENERATING",
      updatedAt: Date.now(),
    });

    // Record status change
    await ctx.db.insert("statusHistory", {
      workflowId: args.workflowId,
      fromStatus: workflow.jobStatus,
      toStatus: "IMAGE_GENERATING",
      timestamp: Date.now(),
    });

    console.log(`🎨 Started image generation for workflow: ${args.workflowId}`);
    return true;
  },
});

export const completeWorkflow = mutation({
  args: {
    workflowId: v.string(),
    imageUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const workflow = await ctx.db
      .query("workflows")
      .withIndex("by_workflow_id", (q) => q.eq("workflowId", args.workflowId))
      .unique();

    if (!workflow) {
      console.error(`Workflow not found: ${args.workflowId}`);
      return false;
    }

    const now = Date.now();
    await ctx.db.patch(workflow._id, {
      status: "completed" as const,
      currentPhase: "Completed",
      jobStatus: "TASK_COMPLETED",
      imageUrl: args.imageUrl,
      updatedAt: now,
      completedAt: now,
    });

    // Record status change
    await ctx.db.insert("statusHistory", {
      workflowId: args.workflowId,
      fromStatus: workflow.jobStatus,
      toStatus: "TASK_COMPLETED",
      timestamp: now,
    });

    console.log(`🎉 Completed workflow: ${args.workflowId}`);
    return true;
  },
});

// === QUERY FUNCTIONS FOR DASHBOARD ===

// Simple system stats function - this was missing!
export const getSystemStats = query({
  args: {},
  handler: async (ctx) => {
    try {
      // Simple counts without complex indexes to avoid issues
      const allConnections = await ctx.db.query("mcpConnections").take(100);
      const connectedCount = allConnections.filter(c => c.status === "connected").length;
      
      const allWorkflows = await ctx.db.query("workflows").take(200);
      const activeWorkflows = allWorkflows.filter(w => w.status !== "completed");
      const completedWorkflows = allWorkflows.filter(w => w.status === "completed");
      
      const totalRevenue = completedWorkflows.reduce((sum, w) => sum + w.amountCents, 0);
      
      return {
        totalConnections: connectedCount,
        totalActiveWorkflows: activeWorkflows.length,
        totalCompletedWorkflows: completedWorkflows.length,
        totalStatusChanges: 0, // TODO: Implement status history count
        totalRevenue,
        uptime: Date.now() - 1700000000000, // Rough uptime calculation
        storageFilePath: "convex://database",
        isTestMode: false
      };
    } catch (error) {
      console.error("Error in getSystemStats:", error);
      // Return fallback stats instead of throwing
      return {
        totalConnections: 0,
        totalActiveWorkflows: 0,
        totalCompletedWorkflows: 0,
        totalStatusChanges: 0,
        totalRevenue: 0,
        uptime: 0,
        storageFilePath: "convex://database",
        isTestMode: false
      };
    }
  },
});

export const getEcosystemStateV2 = query({
  args: {},
  handler: async () => {
    console.log("🔍 Ultra-minimal getEcosystemStateV2...");
    
    return {
      mcpConnections: {},
      activeWorkflows: {},
      completedWorkflows: [],
      transactions: [],
      totalConnections: 0,
      totalWorkflows: 0,
      totalRevenue: 0,
      lastUpdated: new Date(),
      systemStatus: "operational" as const,
    };
  },
});

export const getTransactionRecords = query({
  args: {},
  handler: async (ctx) => {
    try {
      // Use simple query to avoid index issues
      const workflows = await ctx.db.query("workflows").take(100);
      const connections = await ctx.db.query("mcpConnections").take(100);
      
      const connectionMap = new Map(
        connections.map(conn => [conn.connectionId, conn])
      );

      return workflows.map(workflow => {
        const connection = connectionMap.get(workflow.connectionId);
        return {
          agentId: workflow.connectionId,
          agentName: connection?.hostName || "Unknown Agent",
          transactionId: workflow.workflowId,
          jobStatus: workflow.jobStatus,
          amount: workflow.amountCents,
          description: workflow.description,
          paymentLink: workflow.paymentLink || "",
          imageUrl: workflow.imageUrl,
          createdAt: new Date(workflow.createdAt),
          updatedAt: new Date(workflow.updatedAt),
          lastStatusChange: new Date(workflow.updatedAt),
        };
      });
    } catch (error) {
      console.error("Error in getTransactionRecords:", error);
      return [];
    }
  },
});

// Test function to isolate the server error issue
export const testMinimalQuery = query({
  args: {},
  handler: async () => {
    console.log("🧪 Running minimal test query...");
    return {
      test: "success",
      timestamp: new Date(),
      message: "Minimal test function working"
    };
  },
});

// Enhanced transaction function that combines both payments and workflows
export const getCombinedTransactions = query({
  args: {},
  handler: async (ctx) => {
    try {
      console.log("📊 Getting combined transactions from both payments and workflows...");
      
      // Get data from both tables
      const [allWorkflows, allPayments, allConnections] = await Promise.all([
        ctx.db.query("workflows").take(100),
        ctx.db.query("payments").take(100),
        ctx.db.query("mcpConnections").take(100)
      ]);
      
      console.log(`📊 Found ${allWorkflows.length} workflows, ${allPayments.length} payments, ${allConnections.length} connections`);
      
      // Create connection map for agent names
      const connectionMap = new Map(
        allConnections.map(conn => [conn.connectionId, conn])
      );

      // Create workflow map
      const workflowMap = new Map(
        allWorkflows.map(wf => [wf.workflowId, wf])
      );

      const transactions = [];

      // Process workflows first (these have full workflow data)
      for (const workflow of allWorkflows) {
        const connection = connectionMap.get(workflow.connectionId);
        transactions.push({
          agentId: workflow.connectionId,
          agentName: connection?.hostName || "Unknown Agent",
          transactionId: workflow.workflowId,
          jobStatus: workflow.jobStatus,
          amount: workflow.amountCents,
          description: workflow.description,
          paymentLink: workflow.paymentLink || "",
          imageUrl: workflow.imageUrl || "",
          createdAt: workflow.createdAt,
          updatedAt: workflow.updatedAt,
          workflowType: workflow.workflowType,
          status: workflow.status,
          currentPhase: workflow.currentPhase,
          source: "workflow"
        });
      }

      // Process payments that don't have corresponding workflows
      for (const payment of allPayments) {
        if (!workflowMap.has(payment.serviceReferenceId)) {
          // This payment has no corresponding workflow - create a transaction record from payment data
          transactions.push({
            agentId: "unknown", // We don't have connection info for standalone payments
            agentName: "Unknown Agent",
            transactionId: payment.serviceReferenceId,
            jobStatus: payment.status === "PENDING_USER_PAYMENT" ? "PENDING_USER_PAYMENT" : 
                      payment.status === "PAID" ? "PAID" : "FAILED",
            amount: payment.amountCents,
            description: payment.description,
            paymentLink: "", // Standalone payments don't store payment links
            imageUrl: "",
            createdAt: payment.createdAt,
            updatedAt: payment.updatedAt,
            workflowType: "payment_only",
            status: "payment_pending",
            currentPhase: "Payment Only",
            source: "payment"
          });
        }
      }

      // Sort by creation time (newest first)
      transactions.sort((a, b) => b.createdAt - a.createdAt);

      console.log(`📊 Returning ${transactions.length} combined transactions (${allWorkflows.length} from workflows, ${transactions.length - allWorkflows.length} from payments)`);
      return transactions;
    } catch (error) {
      console.error("Error in getCombinedTransactions:", error);
      return [];
    }
  },
});

// Backward compatibility alias
export const getSimpleTransactions = getCombinedTransactions;

// === CLEANUP FUNCTIONS ===

export const clearAllData = mutation({
  args: {},
  handler: async (ctx) => {
    let totalDeleted = 0;

    // Clear workflows
    const workflows = await ctx.db.query("workflows").take(1000);
    for (const record of workflows) {
      await ctx.db.delete(record._id);
      totalDeleted++;
    }

    // Clear connections
    const connections = await ctx.db.query("mcpConnections").take(1000);
    for (const record of connections) {
      await ctx.db.delete(record._id);
      totalDeleted++;
    }

    // Clear workflow steps
    const steps = await ctx.db.query("workflowSteps").take(1000);
    for (const record of steps) {
      await ctx.db.delete(record._id);
      totalDeleted++;
    }

    // Clear status history
    const statusHistory = await ctx.db.query("statusHistory").take(1000);
    for (const record of statusHistory) {
      await ctx.db.delete(record._id);
      totalDeleted++;
    }

    console.log(`🗑️ Cleared ${totalDeleted} workflow records`);
    return totalDeleted;
  },
}); 