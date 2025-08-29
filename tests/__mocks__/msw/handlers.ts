import { http, HttpResponse } from 'msw';

// Mock data storage for stateful testing
const mockPayments = new Map<string, any>();
const mockWorkflows = new Map<string, any>();
const mockImageJobs = new Map<string, any>();
const mockConnections = new Map<string, any>();

// Helper function to create proper Convex response format
function createConvexResponse(result: any) {
  return HttpResponse.json({
    status: 'success',
    value: result
  });
}

function createConvexErrorResponse(error: string) {
  return HttpResponse.json({
    status: 'error',
    errorMessage: error
  }, { status: 400 });
}

// Convex API Mocks
export const convexHandlers = [
  // Convex mutation endpoint
  http.post('https://test.convex.cloud/api/mutation', async ({ request }) => {
    const body = await request.json() as any;
    const path = body.path;
    const args = body.args?.[0] || {};

    // Handle different mutation paths
    if (path === 'workflows:registerConnection') {
      const connectionId = `mock_connection_${Date.now()}`;
      const connection = {
        id: connectionId,
        agentName: args.hostName || 'Test Agent',
        connectionStatus: 'active',
        lastActivity: new Date(),
        createdAt: Date.now(),
      };
      mockConnections.set(connectionId, connection);
      return createConvexResponse(connectionId);
    }
    
    if (path === 'workflows:updateConnectionActivity') {
      return createConvexResponse(true);
    }
    
    if (path === 'workflows:createWorkflow' || path === 'workflows:startWorkflow') {
      const workflow = {
        id: `workflow_${Date.now()}`,
        serviceReferenceId: args.serviceReferenceId || args.workflowId,
        status: 'PAYMENT_PENDING_USER_ACTION',
        createdAt: Date.now(),
      };
      mockWorkflows.set(workflow.serviceReferenceId, workflow);
      return createConvexResponse(workflow.id);
    }
    
    if (path === 'payments:addPayment') {
      const payment = {
        id: `payment_${Date.now()}`,
        ...args,
        createdAt: Date.now(),
      };
      mockPayments.set(args.serviceReferenceId, payment);
      return createConvexResponse(payment.id);
    }
    
    if (path === 'payments:updatePaymentStatus') {
      const payment = mockPayments.get(args.serviceReferenceId);
      if (payment) {
        payment.status = args.status;
        return createConvexResponse(true);
      }
      return createConvexResponse(false);
    }
    
    if (path === 'workflows:updateWorkflowPayment') {
      const workflow = mockWorkflows.get(args.workflowId);
      if (workflow) {
        workflow.omypaymentsInvoiceId = args.omypaymentsInvoiceId;
        workflow.paymentLink = args.paymentLink;
        return createConvexResponse(true);
      }
      return createConvexResponse(false);
    }
    
    if (path === 'workflows:confirmPayment') {
      const workflow = mockWorkflows.get(args.workflowId || args.serviceReferenceId);
      if (workflow) {
        workflow.status = 'PAID';
        return createConvexResponse(true);
      }
      return createConvexResponse(false);
    }
    
    if (path === 'imageJobs:createImageJob') {
      const jobId = args.jobId; // Use the provided jobId from the mutation
      const job = {
        _id: `job_db_${Date.now()}`, // Convex database ID
        jobId: jobId,
        serviceReferenceId: args.serviceReferenceId,
        prompt: args.prompt,
        status: 'PENDING', // Use uppercase to match Convex schema
        attemptCount: 0,
        maxAttempts: args.maxAttempts || 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      mockImageJobs.set(jobId, job);
      return createConvexResponse(job._id); // Return the database ID
    }
    
    if (path === 'imageJobs:startJobProcessing') {
      const job = mockImageJobs.get(args.jobId);
      if (job) {
        job.status = 'PROCESSING';
        job.startedAt = Date.now();
        job.updatedAt = Date.now();
        job.attemptCount = (job.attemptCount || 0) + 1;
        return createConvexResponse(true);
      }
      return createConvexResponse(false);
    }
    
    if (path === 'imageJobs:completeJob') {
      const job = mockImageJobs.get(args.jobId);
      if (job) {
        job.status = 'COMPLETED';
        job.imageUrl = args.imageUrl;
        job.completedAt = Date.now();
        job.updatedAt = Date.now();
        if (job.startedAt) {
          job.processingDurationMs = job.completedAt - job.startedAt;
        }
        return createConvexResponse(true);
      }
      return createConvexResponse(false);
    }
    
    if (path === 'imageJobs:failJob') {
      const job = mockImageJobs.get(args.jobId);
      if (job) {
        job.status = 'FAILED';
        job.errorMessage = args.errorMessage;
        job.completedAt = Date.now();
        job.updatedAt = Date.now();
        if (job.startedAt) {
          job.processingDurationMs = job.completedAt - job.startedAt;
        }
        return createConvexResponse(true);
      }
      return createConvexResponse(false);
    }
    
    // Default response for unhandled mutations
    return createConvexResponse(true);
  }),

  // Convex query endpoint
  http.post('https://test.convex.cloud/api/query', async ({ request }) => {
    const body = await request.json() as any;
    const path = body.path;
    const args = body.args?.[0] || {};

    // Handle different query paths
    if (path === 'payments:getPayment') {
      const payment = mockPayments.get(args.serviceReferenceId);
      return createConvexResponse(payment || null);
    }
    
    if (path === 'payments:getPaymentByInvoiceId') {
      const payment = Array.from(mockPayments.values()).find(
        p => p.omypaymentsInvoiceId === args.omypaymentsInvoiceId
      );
      return createConvexResponse(payment || null);
    }
    
    if (path === 'workflows:getSystemStats') {
      return createConvexResponse({
        totalConnections: mockConnections.size,
        totalActiveWorkflows: Array.from(mockWorkflows.values()).filter(w => w.status !== 'TASK_COMPLETED').length,
        totalCompletedWorkflows: Array.from(mockWorkflows.values()).filter(w => w.status === 'TASK_COMPLETED').length,
        totalRevenue: Array.from(mockPayments.values()).reduce((sum, p) => sum + (p.amountCents || 0), 0),
        uptime: 86400000,
        storageFilePath: 'convex://database',
        isTestMode: true,
      });
    }
    
    if (path === 'workflows:getEcosystemState') {
      const transactions = Array.from(mockWorkflows.values()).map(w => ({
        transactionId: w.serviceReferenceId,
        jobStatus: w.status,
        amount: mockPayments.get(w.serviceReferenceId)?.amountCents || 0,
        agentName: 'Test Agent',
        agentId: 'test_agent',
        description: w.description || 'Test transaction',
        paymentLink: w.paymentLink,
        imageUrl: w.imageUrl,
        createdAt: new Date(w.createdAt),
        updatedAt: new Date(w.createdAt),
        lastStatusChange: new Date(w.createdAt),
      }));
      
      const mcpConnections: any = {};
      mockConnections.forEach((conn, id) => {
        mcpConnections[id] = conn;
      });
      
      return createConvexResponse({
        mcpConnections,
        activeWorkflows: {},
        completedWorkflows: [],
        transactions,
        totalConnections: mockConnections.size,
        totalWorkflows: mockWorkflows.size,
        totalRevenue: Array.from(mockPayments.values()).reduce((sum, p) => sum + (p.amountCents || 0), 0),
        lastUpdated: new Date(),
        systemStatus: 'operational',
      });
    }
    
    if (path === 'workflows:getTransactionRecords') {
      const transactions = Array.from(mockWorkflows.values()).map(w => ({
        transactionId: w.serviceReferenceId,
        jobStatus: w.status,
        amount: mockPayments.get(w.serviceReferenceId)?.amountCents || 0,
        agentName: 'Test Agent',
        agentId: 'test_agent',
        description: w.description || 'Test transaction',
        paymentLink: w.paymentLink,
        imageUrl: w.imageUrl,
        createdAt: new Date(w.createdAt),
        updatedAt: new Date(w.createdAt),
        lastStatusChange: new Date(w.createdAt),
      }));
      return createConvexResponse(transactions);
    }
    
    if (path === 'dashboard:getLiveData') {
      const transactions = Array.from(mockWorkflows.values()).map(w => ({
        transactionId: w.serviceReferenceId,
        jobStatus: w.status,
        amount: (mockPayments.get(w.serviceReferenceId)?.amountCents || 0) / 100,
        agentName: 'Test Agent',
        agentId: 'test_agent',
        description: w.description || 'Test transaction',
        paymentLink: w.paymentLink,
        imageUrl: w.imageUrl,
        createdAt: new Date(w.createdAt),
        updatedAt: new Date(w.createdAt),
        lastStatusChange: new Date(w.createdAt),
      }));
      
      return createConvexResponse({
        transactions,
        ecosystemOverview: {
          totalConnections: mockWorkflows.size,
          activeWorkflows: Array.from(mockWorkflows.values()).filter(w => w.status !== 'TASK_COMPLETED').length,
          completedWorkflows: Array.from(mockWorkflows.values()).filter(w => w.status === 'TASK_COMPLETED').length,
          totalRevenue: Array.from(mockPayments.values()).reduce((sum, p) => sum + (p.amountCents || 0), 0) / 100,
          systemStatus: 'operational',
          lastActivity: new Date(),
        },
        payments: Array.from(mockPayments.values()),
        imageJobs: Array.from(mockImageJobs.values()),
      });
    }
    
    if (path === 'imageJobs:getJobStatus') {
      const job = mockImageJobs.get(args.jobId);
      if (!job) {
        return createConvexResponse(null);
      }
      
      // Calculate processing time if applicable
      let processingTimeMs = undefined;
      if (job.startedAt && job.completedAt) {
        processingTimeMs = job.completedAt - job.startedAt;
      } else if (job.startedAt) {
        processingTimeMs = Date.now() - job.startedAt;
      }
      
      return createConvexResponse({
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
      });
    }
    
    if (path === 'imageJobs:getJobByServiceRef') {
      // Find most recent job for this service reference
      const jobs = Array.from(mockImageJobs.values())
        .filter(job => job.serviceReferenceId === args.serviceReferenceId)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      
      const job = jobs[0];
      if (!job) {
        return createConvexResponse(null);
      }
      
      // Calculate processing time if applicable
      let processingTimeMs = undefined;
      if (job.startedAt && job.completedAt) {
        processingTimeMs = job.completedAt - job.startedAt;
      } else if (job.startedAt) {
        processingTimeMs = Date.now() - job.startedAt;
      }
      
      return createConvexResponse({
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
      });
    }
    
    if (path === 'imageJobs:getPendingJobs') {
      const pendingJobs = Array.from(mockImageJobs.values())
        .filter(j => j.status === 'PENDING')
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)) // FIFO order
        .slice(0, args.limit || 10)
        .map(job => ({
          jobId: job.jobId,
          serviceReferenceId: job.serviceReferenceId,
          prompt: job.prompt,
          attemptCount: job.attemptCount,
          maxAttempts: job.maxAttempts,
          createdAt: job.createdAt,
        }));
      return createConvexResponse(pendingJobs);
    }
    
    if (path === 'imageJobs:getJobStats') {
      const jobs = Array.from(mockImageJobs.values());
      const pending = jobs.filter(j => j.status === 'PENDING');
      const processing = jobs.filter(j => j.status === 'PROCESSING');
      const completed = jobs.filter(j => j.status === 'COMPLETED');
      const failed = jobs.filter(j => j.status === 'FAILED');
      
      // Calculate average processing time for completed jobs
      const completedWithTimes = completed.filter(job => job.processingDurationMs);
      const avgProcessingTime = completedWithTimes.length > 0 
        ? completedWithTimes.reduce((sum, job) => sum + (job.processingDurationMs || 0), 0) / completedWithTimes.length
        : 0;
      
      const stats = {
        pending: pending.length,
        processing: processing.length,
        completed: completed.length,
        failed: failed.length,
        total: jobs.length,
        avgProcessingTimeMs: avgProcessingTime > 0 ? Math.round(avgProcessingTime) : null,
        lastUpdated: Date.now(),
      };
      return createConvexResponse(stats);
    }
    
    // Default response for unhandled queries
    return createConvexResponse(null);
  }),
];

// Omypayments API Mocks
export const omypaymentsHandlers = [
  // Create Invoice - Match both prod and sandbox URLs
  http.post('https://api.omypayments.com/2.0/merchant/create-invoice', async ({ request }) => {
    const body = await request.json() as any;
    
    return HttpResponse.json({
      transactionId: `mock_tx_${Date.now()}`,
      invoiceUrl: `https://checkout.omypayments.com/test/${body.referenceNumber}`,
      status: 'pending',
      extraData: body.extraData,
    });
  }),
  
  http.post('https://sandbox.omypayments.com/api/v1/invoices', async ({ request }) => {
    const body = await request.json() as any;
    
    return HttpResponse.json({
      id: `inv_test_${Date.now()}`,
      payment_link: `https://sandbox.omypayments.com/pay/${body.metadata?.serviceReferenceId || 'test'}`,
      status: 'pending',
      amount: body.amount,
      currency: body.currency,
      metadata: body.metadata,
    });
  }),
  
  // Webhook endpoint (if needed for testing)
  http.post('/api/omypayments-webhook', () => {
    return HttpResponse.json({ success: true });
  }),
  
  // Process image jobs endpoint
  http.post('/api/process-image-jobs', () => {
    const jobs = Array.from(mockImageJobs.values());
    const pendingJobs = jobs.filter(j => j.status === 'pending');
    
    // Simulate processing pending jobs
    let processedCount = 0;
    pendingJobs.forEach(job => {
      job.status = 'completed';
      job.imageUrl = `https://mock-result.com/${job.jobId}.png`;
      job.completedAt = Date.now();
      processedCount++;
    });
    
    return HttpResponse.json({
      success: true,
      message: processedCount > 0 ? `Processed ${processedCount} jobs` : 'No pending jobs to process',
      processedJobs: processedCount,
      totalPending: pendingJobs.length
    });
  }),
  
  http.get('/api/process-image-jobs', () => {
    const jobs = Array.from(mockImageJobs.values());
    const pending = jobs.filter(j => j.status === 'pending').length;
    const processing = jobs.filter(j => j.status === 'processing').length;
    const completed = jobs.filter(j => j.status === 'completed').length;
    const failed = jobs.filter(j => j.status === 'failed').length;
    
    return HttpResponse.json({
      success: true,
      queueStats: { pending, processing, completed, failed },
      message: `Queue has ${pending} pending, ${processing} processing, ${completed} completed, ${failed} failed jobs`
    });
  }),
];

// OpenAI API Mocks
export const openAIHandlers = [
  // Image Generation
  http.post('https://api.openai.com/v1/images/generations', async ({ request }) => {
    const body = await request.json() as any;
    
    // gpt-image-1 always returns base64 data when using output_format
    const responseData: any = {
      revised_prompt: body.prompt,
      // Mock base64 image data (tiny 1x1 PNG) - gpt-image-1 returns b64_json
      b64_json: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    };
    
    return HttpResponse.json({
      created: Date.now(),
      data: [responseData],
    });
  }),
];

// ImageKit API Mocks
export const imageKitHandlers = [
  // Upload Image
  http.post('https://upload.imagekit.io/api/v1/files/upload', async ({ request }) => {
    try {
      // Handle both formData and other content types gracefully
      let fileName = `test-image-${Date.now()}.jpg`;
      
      const contentType = request.headers.get('content-type');
      if (contentType && contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        fileName = (formData.get('fileName') as string) || fileName;
      }
      
      return HttpResponse.json({
        fileId: `mock_file_${Date.now()}`,
        name: fileName,
        url: `https://ik.imagekit.io/test/${fileName}`,
        thumbnail: `https://ik.imagekit.io/test/tr:w-200/${fileName}`,
        size: 1024000,
        fileType: 'image',
      });
    } catch (error) {
      // Fallback for any parsing errors
      const fileName = `fallback-image-${Date.now()}.jpg`;
      return HttpResponse.json({
        fileId: `mock_file_${Date.now()}`,
        name: fileName,
        url: `https://ik.imagekit.io/test/${fileName}`,
        thumbnail: `https://ik.imagekit.io/test/tr:w-200/${fileName}`,
        size: 1024000,
        fileType: 'image',
      });
    }
  }),
];

// Combine all handlers
export const handlers = [
  ...convexHandlers,
  ...omypaymentsHandlers,
  ...openAIHandlers,
  ...imageKitHandlers,
];