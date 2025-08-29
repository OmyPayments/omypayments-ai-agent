import { vi } from 'vitest';

// Mock the Convex client
export const convex = {
  query: vi.fn(),
  mutation: vi.fn(),
  action: vi.fn(),
  subscription: vi.fn(),
};

// Mock ConvexPaymentStore
export class ConvexPaymentStore {
  addPayment = vi.fn().mockResolvedValue('mock_payment_id');
  updatePaymentStatus = vi.fn().mockResolvedValue(true);
  getPayment = vi.fn().mockResolvedValue(null);
  getPaymentByInvoiceId = vi.fn().mockResolvedValue(null);
  clearAllPayments = vi.fn().mockResolvedValue(0);
  getAllPayments = vi.fn().mockResolvedValue([]);
}

// Mock ConvexWorkflowTracker
export class ConvexWorkflowTracker {
  registerConnection = vi.fn().mockResolvedValue('mock_connection_id');
  registerConnectionWithId = vi.fn().mockResolvedValue('mock_connection_id');
  updateConnectionActivity = vi.fn().mockResolvedValue(true);
  startWorkflow = vi.fn().mockResolvedValue('mock_workflow_id');
  updateWorkflowPayment = vi.fn().mockResolvedValue(true);
  updateWorkflowPaymentLink = vi.fn().mockResolvedValue(true);
  confirmPayment = vi.fn().mockResolvedValue(true);
  startImageGeneration = vi.fn().mockResolvedValue(true);
  completeWorkflow = vi.fn().mockResolvedValue(true);
  failWorkflow = vi.fn().mockResolvedValue(true);
  getSystemStats = vi.fn().mockResolvedValue({
    totalConnections: 5,
    totalActiveWorkflows: 2,
    totalCompletedWorkflows: 10,
    totalStatusChanges: 50,
    totalRevenue: 5000,
    uptime: 3600000,
    storageFilePath: 'mock://database',
    isTestMode: true,
  });
  getTransactionRecords = vi.fn().mockResolvedValue([]);
  clearAllData = vi.fn().mockResolvedValue(0);
  getStatusHistory = vi.fn().mockResolvedValue([
    {
      timestamp: new Date(),
      serviceReferenceId: 'test_service_1',
      oldStatus: 'PENDING',
      newStatus: 'PAID',
      agentId: 'test_agent_1'
    }
  ]);
  getEcosystemState = vi.fn().mockResolvedValue({
    mcpConnections: {
      'conn_test_1': {
        id: 'conn_test_1',
        agentName: 'Test Agent 1',
        connectionStatus: 'active',
        lastActivity: new Date(),
      }
    },
    activeWorkflows: {
      'workflow_test_1': {
        id: 'workflow_test_1',
        serviceReferenceId: 'service_test_1',
        status: 'PAYMENT_PENDING_USER_ACTION',
        agentId: 'conn_test_1',
      }
    },
    completedWorkflows: [],
    transactions: [
      {
        transactionId: 'service_test_1',
        jobStatus: 'PAYMENT_PENDING_USER_ACTION',
        amount: 5,
        agentName: 'Test Agent 1',
        agentId: 'conn_test_1',
        description: 'Test transaction',
        paymentLink: 'https://pay.test.com/test',
        imageUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastStatusChange: new Date(),
      }
    ],
    totalConnections: 1,
    totalWorkflows: 1,
    totalRevenue: 500,
    lastUpdated: new Date(),
    lastActivity: new Date(),
    systemStatus: 'operational' as const,
  });
}

// Create instances to export
export const convexPaymentStore = new ConvexPaymentStore();
export const convexWorkflowTracker = new ConvexWorkflowTracker();

// Export the API mock as well
export const api = {
  workflows: {
    registerConnection: vi.fn(),
    updateConnectionActivity: vi.fn(),
    startWorkflow: vi.fn(),
    updateWorkflowPayment: vi.fn(),
    confirmPayment: vi.fn(),
    startImageGeneration: vi.fn(),
    completeWorkflow: vi.fn(),
    getSystemStats: vi.fn(),
    getTransactionRecords: vi.fn(),
    getCombinedTransactions: vi.fn(),
    clearAllData: vi.fn(),
  },
  payments: {
    createPayment: vi.fn(),
    updatePaymentStatus: vi.fn(),
    getPayment: vi.fn(),
    getPaymentByServiceRef: vi.fn(),
  },
  imageJobs: {
    createJob: vi.fn(),
    updateJobStatus: vi.fn(),
    getJob: vi.fn(),
    getPendingJobs: vi.fn(),
  },
  dashboard: {
    getAllPayments: vi.fn(),
  },
};