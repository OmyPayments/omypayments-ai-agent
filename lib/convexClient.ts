import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

// Initialize Convex client with enhanced logging
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL!;
if (!convexUrl) {
  throw new Error("NEXT_PUBLIC_CONVEX_URL environment variable is not set");
}

console.log('🔗 [Convex Client] Initializing with URL:', convexUrl);
console.log('🔗 [Convex Client] Environment:', process.env.NODE_ENV);
console.log('🔗 [Convex Client] Timestamp:', new Date().toISOString());

export const convex = new ConvexHttpClient(convexUrl);

// === PAYMENT STORE REPLACEMENT ===

export class ConvexPaymentStore {
  async addPayment(data: {
    serviceReferenceId: string;
    omypaymentsInvoiceId: string;
    amountCents: number;
    status: "PENDING_USER_PAYMENT" | "PAID" | "FAILED";
    description: string;
  }) {
    try {
      console.log('💳 [Convex Payment] Adding payment:', {
        serviceReferenceId: data.serviceReferenceId,
        omypaymentsInvoiceId: data.omypaymentsInvoiceId,
        amountCents: data.amountCents,
        status: data.status,
        description: data.description ? data.description.substring(0, 50) + '...' : 'No description'
      });
      const result = await convex.mutation(api.payments.addPayment, data);
      console.log('💳 [Convex Payment] Successfully added payment:', result);
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to add payment:", error);
      console.error("💳 [Convex Payment] Error details:", {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack?.substring(0, 500) : undefined
      });
      throw error;
    }
  }

  async getPayment(serviceReferenceId: string) {
    try {
      console.log('💳 [Convex Payment] Getting payment:', serviceReferenceId);
      const result = await convex.query(api.payments.getPayment, { serviceReferenceId });
      console.log('💳 [Convex Payment] Got payment result:', result ? 'found' : 'not found');
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to get payment:", error);
      console.error("💳 [Convex Payment] Query details:", { serviceReferenceId });
      return undefined;
    }
  }

  async updatePaymentStatus(
    serviceReferenceId: string, 
    status: "PENDING_USER_PAYMENT" | "PAID" | "FAILED"
  ) {
    try {
      console.log('💳 [Convex Payment] Updating status:', { serviceReferenceId, status });
      const result = await convex.mutation(api.payments.updatePaymentStatus, {
        serviceReferenceId,
        status,
      });
      console.log('💳 [Convex Payment] Status updated successfully:', result);
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to update payment status:", error);
      return false;
    }
  }

  async getPaymentByInvoiceId(omypaymentsInvoiceId: string) {
    try {
      console.log('💳 [Convex Payment] Getting payment by invoice:', omypaymentsInvoiceId);
      const result = await convex.query(api.payments.getPaymentByInvoiceId, { omypaymentsInvoiceId });
      console.log('💳 [Convex Payment] Invoice query result:', result ? 'found' : 'not found');
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to get payment by invoice ID:", error);
      return undefined;
    }
  }

  async getAllPayments() {
    try {
      console.log('💳 [Convex Payment] Getting all payments...');
      const result = await convex.query(api.payments.getAllPayments, {});
      console.log(`💳 [Convex Payment] Retrieved ${result?.length || 0} payments`);
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to get all payments:", error);
      return [];
    }
  }

  async clear() {
    try {
      console.log('💳 [Convex Payment] Clearing all payments...');
      const result = await convex.mutation(api.payments.clearAllPayments, {});
      console.log('💳 [Convex Payment] Cleared payments:', result);
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to clear payments:", error);
      return 0;
    }
  }

  async cleanupOldPayments(daysOld: number = 30) {
    try {
      console.log(`💳 [Convex Payment] Cleaning up payments older than ${daysOld} days...`);
      const result = await convex.mutation(api.payments.cleanupOldPayments, { daysOld });
      console.log('💳 [Convex Payment] Cleanup result:', result);
      return result;
    } catch (error) {
      console.error("💳 [Convex Payment] Failed to cleanup old payments:", error);
      return 0;
    }
  }
}

// === WORKFLOW TRACKER REPLACEMENT ===

export class ConvexWorkflowTracker {
  async registerConnection(data: {
    hostName: string;
    agentType?: string;
    capabilities?: string[];
    userAgent?: string;
  }) {
    try {
      // Generate a unique connection ID
      const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      
      console.log('📡 [Convex Workflow] Registering connection:', {
        connectionId,
        hostName: data.hostName,
        agentType: data.agentType,
        capabilities: data.capabilities,
        userAgent: data.userAgent?.substring(0, 100)
      });

      await convex.mutation(api.workflows.registerConnection, {
        connectionId,
        ...data,
      });
      
      console.log(`📡 [Convex Workflow] Registered connection: ${connectionId}`);
      return connectionId;
    } catch (error) {
      console.error("📡 [Convex Workflow] Failed to register connection:", error);
      console.error("📡 [Convex Workflow] Connection data:", data);
      throw error;
    }
  }

  async updateConnectionActivity(connectionId: string, toolUsed?: string) {
    try {
      console.log('📡 [Convex Workflow] Updating activity:', { connectionId, toolUsed });
      const result = await convex.mutation(api.workflows.updateConnectionActivity, {
        connectionId,
        toolUsed,
      });
      console.log('📡 [Convex Workflow] Activity updated:', result);
      return result;
    } catch (error) {
      console.error("📡 [Convex Workflow] Failed to update connection activity:", error);
      return false;
    }
  }

  async startWorkflow(
    workflowId: string,
    connectionId: string,
    amountCents: number,
    description: string,
    imagePrompt?: string
  ) {
    try {
      console.log('🔄 [Convex Workflow] Starting workflow:', {
        workflowId,
        connectionId,
        amountCents,
        description: description.substring(0, 50) + '...',
        imagePrompt: imagePrompt?.substring(0, 50) + '...'
      });
      const result = await convex.mutation(api.workflows.startWorkflow, {
        workflowId,
        connectionId,
        amountCents,
        description,
        imagePrompt,
      });
      console.log('🔄 [Convex Workflow] Workflow started:', result);
      return result;
    } catch (error) {
      console.error("🔄 [Convex Workflow] Failed to start workflow:", error);
      throw error;
    }
  }

  async updateWorkflowPayment(
    workflowId: string,
    omypaymentsInvoiceId: string,
    paymentLink: string
  ) {
    try {
      console.log('💰 [Convex Workflow] Updating payment:', {
        workflowId,
        omypaymentsInvoiceId,
        paymentLink: paymentLink.substring(0, 100) + '...'
      });
      const result = await convex.mutation(api.workflows.updateWorkflowPayment, {
        workflowId,
        omypaymentsInvoiceId,
        paymentLink,
      });
      console.log('💰 [Convex Workflow] Payment updated:', result);
      return result;
    } catch (error) {
      console.error("💰 [Convex Workflow] Failed to update workflow payment:", error);
      return false;
    }
  }

  async confirmPayment(workflowId: string) {
    try {
      console.log('✅ [Convex Workflow] Confirming payment:', workflowId);
      const result = await convex.mutation(api.workflows.confirmPayment, { workflowId });
      console.log('✅ [Convex Workflow] Payment confirmed:', result);
      return result;
    } catch (error) {
      console.error("✅ [Convex Workflow] Failed to confirm payment:", error);
      return false;
    }
  }

  async startImageGeneration(workflowId: string) {
    try {
      console.log('🎨 [Convex Workflow] Starting image generation:', workflowId);
      const result = await convex.mutation(api.workflows.startImageGeneration, { workflowId });
      console.log('🎨 [Convex Workflow] Image generation started:', result);
      return result;
    } catch (error) {
      console.error("🎨 [Convex Workflow] Failed to start image generation:", error);
      return false;
    }
  }

  async completeWorkflow(workflowId: string, imageUrl: string) {
    try {
      console.log('🏁 [Convex Workflow] Completing workflow:', {
        workflowId,
        imageUrl: imageUrl.substring(0, 100) + '...'
      });
      const result = await convex.mutation(api.workflows.completeWorkflow, {
        workflowId,
        imageUrl,
      });
      console.log('🏁 [Convex Workflow] Workflow completed:', result);
      return result;
    } catch (error) {
      console.error("🏁 [Convex Workflow] Failed to complete workflow:", error);
      return false;
    }
  }

  // Dashboard data methods
  async getEcosystemState() {
    try {
      console.log('📊 [Convex Workflow] Using workaround: constructing state from working functions...');
      
      // Use enhanced function to get combined data from both payments and workflows
      const [systemStats, workflowTransactions] = await Promise.all([
        convex.query(api.workflows.getSystemStats, {}),
        convex.query(api.workflows.getCombinedTransactions, {})
      ]);
      
      console.log('📊 [Convex Workflow] Successfully fetched workflow data from working functions');
      console.log(`📊 [Convex Workflow] Found ${workflowTransactions?.length || 0} workflow transactions`);
      
      // Separate active and completed workflows
      const activeWorkflows = workflowTransactions?.filter(t => t.status !== "completed") || [];
      const completedWorkflows = workflowTransactions?.filter(t => t.status === "completed") || [];
      
      // Construct response using real workflow data
      return {
        mcpConnections: {}, // TODO: Add connection data when needed
        activeWorkflows: activeWorkflows.reduce((acc, wf) => {
          acc[wf.transactionId] = wf;
          return acc;
        }, {} as Record<string, unknown>),
        completedWorkflows: completedWorkflows,
        transactions: workflowTransactions?.map(tx => ({
          agentId: tx.agentId,
          agentName: tx.agentName,
          transactionId: tx.transactionId,
          jobStatus: tx.jobStatus,
          amount: tx.amount,
          description: tx.description,
          paymentLink: tx.paymentLink,
          imageUrl: tx.imageUrl,
          createdAt: new Date(tx.createdAt),
          updatedAt: new Date(tx.updatedAt),
          lastStatusChange: new Date(tx.updatedAt),
        })) || [],
        totalConnections: systemStats?.totalConnections || 0,
        totalWorkflows: systemStats?.totalActiveWorkflows + systemStats?.totalCompletedWorkflows || 0,
        totalRevenue: systemStats?.totalRevenue || 0,
        lastUpdated: new Date(),
        systemStatus: "operational" as const,
      };
    } catch (error) {
      console.error("📊 [Convex Workflow] Workaround failed, using fallback:", error);
      
      // Return fallback data with error context
      return {
        mcpConnections: {},
        activeWorkflows: {},
        completedWorkflows: [],
        transactions: [],
        totalConnections: 0,
        totalWorkflows: 0,
        totalRevenue: 0,
        lastUpdated: new Date(),
        systemStatus: "error" as const,
        errorDetails: {
          type: error instanceof Error ? error.name : 'UnknownError',
          message: error instanceof Error ? error.message : String(error),
          timestamp: new Date().toISOString()
        }
      };
    }
  }

  async getTransactionRecords() {
    try {
      console.log('📊 [Convex Workflow] Getting combined transaction records from payments and workflows...');
      const data = await convex.query(api.workflows.getCombinedTransactions, {});
      console.log(`📊 [Convex Workflow] Retrieved ${data?.length || 0} combined transaction records`);
      return data || [];
    } catch (error) {
      console.error("📊 [Convex Workflow] Failed to get transaction records:", error);
      // Fallback to the old method if the new one fails
      try {
        console.log('📊 [Convex Workflow] Falling back to simple transactions...');
        const fallbackData = await convex.query(api.workflows.getSimpleTransactions, {});
        return fallbackData || [];
      } catch (fallbackError) {
        console.error("📊 [Convex Workflow] Fallback also failed:", fallbackError);
        return [];
      }
    }
  }

  async clearAllData() {
    try {
      await convex.mutation(api.workflows.clearAllData, {});
      await convex.mutation(api.payments.clearAllPayments, {});
      console.log("🗑️ Cleared all Convex data");
    } catch (error) {
      console.error("Failed to clear all data:", error);
      throw error;
    }
  }

  // System stats method for compatibility with old API endpoints
  async getSystemStats() {
    try {
      console.log('📊 [Convex Workflow] Getting system stats via workflows.getSystemStats...');
      console.log('📊 [Convex Workflow] API reference:', api.workflows.getSystemStats);
      
      const data = await convex.query(api.workflows.getSystemStats, {});
      console.log('📊 [Convex Workflow] System stats fetched successfully:', data);
      return data;
    } catch (error) {
      console.error("📊 [Convex Workflow] Failed to get system stats:", error);
      console.error("📊 [Convex Workflow] Error details:", {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack?.substring(0, 500) : undefined,
        apiReference: api.workflows.getSystemStats
      });
      
      return {
        totalConnections: 0,
        totalActiveWorkflows: 0,
        totalCompletedWorkflows: 0,
        totalStatusChanges: 0,
        totalRevenue: 0,
        uptime: 0,
        storageFilePath: "convex://database",
        isTestMode: process.env.NODE_ENV === 'test'
      };
    }
  }

  // Status history method for compatibility (TODO: implement proper status history in Convex)
  async getStatusHistory(workflowId?: string) {
    try {
      // For now, return empty array - we need to implement status history in Convex
      console.log(`⚠️ Status history not yet implemented in Convex - returning empty array${workflowId ? ` for workflow ${workflowId}` : ''}`);
      return [];
    } catch (error) {
      console.error("Failed to get status history:", error);
      return [];
    }
  }

  // Register connection with existing connection ID (for MCP server compatibility)
  async registerConnectionWithId(connectionId: string, data: {
    hostName: string;
    agentType?: string;
    capabilities?: string[];
    userAgent?: string;
  }) {
    try {
      await convex.mutation(api.workflows.registerConnection, {
        connectionId,
        ...data,
      });
      
      console.log(`📡 Registered connection with ID: ${connectionId}`);
      return connectionId;
    } catch (error) {
      console.error("Failed to register connection with ID:", error);
      throw error;
    }
  }
}

// Create singleton instances
export const convexPaymentStore = new ConvexPaymentStore();
export const convexWorkflowTracker = new ConvexWorkflowTracker(); 