import { query } from "./_generated/server";

// Simple dashboard data query with proper typing
export const getLiveData = query({
  args: {},
  handler: async (ctx) => {
    // Get connections
    const connections = await ctx.db
      .query("mcpConnections")
      .withIndex("by_status", (q) => q.eq("status", "connected"))
      .take(50);

    // Get workflows
    const workflows = await ctx.db
      .query("workflows")
      .withIndex("by_created_at")
      .order("desc")
      .take(100);

    // Separate active and completed workflows
    const activeWorkflows = workflows.filter(w => w.status !== "completed");
    const completedWorkflows = workflows.filter(w => w.status === "completed");

    // Calculate total revenue from completed workflows
    const totalRevenue = completedWorkflows.reduce((sum, w) => sum + w.amountCents, 0);

    // Transform connections to expected format
    const mcpConnections: Record<string, any> = {};
    for (const conn of connections) {
      mcpConnections[conn.connectionId] = {
        connectionId: conn.connectionId,
        hostName: conn.hostName,
        connectedAt: new Date(conn.connectedAt),
        lastActivity: new Date(conn.lastActivity),
        status: conn.status,
        toolsUsed: conn.toolsUsed,
        totalRequests: conn.totalRequests,
        agentType: conn.agentType || "fluxo-image",
        capabilities: conn.capabilities || ["payment_processing", "image_generation"],
      };
    }

    // Transform workflows to transaction records
    const transactions = workflows.map(workflow => {
      const connection = connections.find(c => c.connectionId === workflow.connectionId);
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

    return {
      mcpConnections,
      activeWorkflows: {},
      completedWorkflows,
      transactions,
      totalConnections: connections.length,
      totalWorkflows: workflows.length,
      totalRevenue,
      lastUpdated: new Date(),
      systemStatus: "operational" as const,
    };
  },
}); 