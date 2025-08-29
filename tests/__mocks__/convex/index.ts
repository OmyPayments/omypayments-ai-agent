import { vi } from 'vitest';

// Mock Convex client
export const mockConvexClient = {
  query: vi.fn(),
  mutation: vi.fn(),
  action: vi.fn(),
  subscription: vi.fn(),
};

// Mock workflow tracker
export const mockConvexWorkflowTracker = {
  registerConnection: vi.fn().mockResolvedValue('mock_connection_id'),
  registerConnectionWithId: vi.fn().mockResolvedValue('mock_connection_id'),
  updateConnectionActivity: vi.fn().mockResolvedValue(true),
  startWorkflow: vi.fn().mockResolvedValue(true),
  updateWorkflowPaymentLink: vi.fn().mockResolvedValue(true),
  updateWorkflowPayment: vi.fn().mockResolvedValue(true),
  confirmPayment: vi.fn().mockResolvedValue(true),
  startImageGeneration: vi.fn().mockResolvedValue(true),
  completeWorkflow: vi.fn().mockResolvedValue(true),
  failWorkflow: vi.fn().mockResolvedValue(true),
  getSystemStats: vi.fn().mockResolvedValue({
    totalConnections: 5,
    totalActiveWorkflows: 2,
    totalCompletedWorkflows: 10,
    totalStatusChanges: 50,
    totalRevenue: 5000,
    uptime: 3600000,
    storageFilePath: 'convex://database',
    isTestMode: true,
  }),
  getTransactionRecords: vi.fn().mockResolvedValue([]),
  clearAllData: vi.fn().mockResolvedValue(0),
  getEcosystemState: vi.fn().mockResolvedValue({
    mcpConnections: {},
    activeWorkflows: {},
    completedWorkflows: [],
    transactions: [],
    totalConnections: 0,
    totalWorkflows: 0,
    totalRevenue: 0,
    lastUpdated: new Date(),
    systemStatus: 'operational' as const,
  }),
};

// Mock Convex functions
export const mockApi = {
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