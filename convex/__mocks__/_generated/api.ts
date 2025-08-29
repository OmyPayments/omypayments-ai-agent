// Mock Convex API endpoints
export const api = {
  workflows: {
    createWorkflow: 'workflows:createWorkflow',
    updateWorkflowStatus: 'workflows:updateWorkflowStatus',
    registerConnection: 'workflows:registerConnection',
    updateConnectionActivity: 'workflows:updateConnectionActivity',
    startWorkflow: 'workflows:startWorkflow',
    updateWorkflowPayment: 'workflows:updateWorkflowPayment',
    confirmPayment: 'workflows:confirmPayment',
    startImageGeneration: 'workflows:startImageGeneration',
    completeWorkflow: 'workflows:completeWorkflow',
    getSystemStats: 'workflows:getSystemStats',
    getCombinedTransactions: 'workflows:getCombinedTransactions',
    getSimpleTransactions: 'workflows:getSimpleTransactions',
    clearAllData: 'workflows:clearAllData',
  },
  payments: {
    addPayment: 'payments:addPayment',
    getPayment: 'payments:getPayment',
    getPaymentByInvoiceId: 'payments:getPaymentByInvoiceId',
    updatePaymentStatus: 'payments:updatePaymentStatus',
    getAllPayments: 'payments:getAllPayments',
    clearAllPayments: 'payments:clearAllPayments',
    cleanupOldPayments: 'payments:cleanupOldPayments',
    recordPayment: 'payments:recordPayment',
  },
  imageJobs: {
    createJob: 'imageJobs:createJob',
    updateJobStatus: 'imageJobs:updateJobStatus',
    getJob: 'imageJobs:getJob',
    getPendingJobs: 'imageJobs:getPendingJobs',
  },
};