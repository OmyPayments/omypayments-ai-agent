import { bench, describe } from 'vitest';
import { formatCurrency, formatPercentage, formatRelativeTime, cn } from '../../lib/utils';
import { convertLiveDataToDashboard } from '../../lib/dashboardAdapter';
import type { WorkflowEvent } from '../../convex/_generated/dataModel';

describe('Utility Functions Performance', () => {
  bench('formatCurrency - typical amounts', () => {
    formatCurrency(1234.56);
    formatCurrency(99.99);
    formatCurrency(0.01);
    formatCurrency(1000000);
  });

  bench('formatPercentage - various values', () => {
    formatPercentage(0.1234);
    formatPercentage(0.99);
    formatPercentage(1.5);
    formatPercentage(0);
  });

  bench('formatRelativeTime - date calculations', () => {
    const now = Date.now();
    formatRelativeTime(now);
    formatRelativeTime(now - 60000); // 1 minute ago
    formatRelativeTime(now - 3600000); // 1 hour ago
    formatRelativeTime(now - 86400000); // 1 day ago
  });

  bench('cn - className merging', () => {
    cn('base-class');
    cn('base-class', 'additional-class');
    cn('base-class', { active: true, disabled: false });
    cn('base-class', 'override-class', { complex: true }, undefined, null);
  });
});

describe('Dashboard Adapter Performance', () => {
  const mockWorkflow: WorkflowEvent = {
    _id: 'test_id' as any,
    _creationTime: Date.now(),
    serviceReferenceId: 'ref_123',
    agentId: 'agent_1',
    agentName: 'Test Agent',
    timestamp: Date.now(),
    type: 'payment.initiated',
    status: 'pending',
    metadata: {
      amountCents: 500,
      currency: 'USD',
    },
  };

  bench('convertLiveDataToDashboard - single workflow', () => {
    convertLiveDataToDashboard({
      workflows: [mockWorkflow],
      imageJobs: [],
      payments: [],
    });
  });

  bench('convertLiveDataToDashboard - 100 workflows', () => {
    const workflows = Array(100).fill(null).map((_, i) => ({
      ...mockWorkflow,
      _id: `test_${i}` as any,
      serviceReferenceId: `ref_${i}`,
    }));

    convertLiveDataToDashboard({
      workflows,
      imageJobs: [],
      payments: [],
    });
  });

  bench('convertLiveDataToDashboard - 1000 workflows', () => {
    const workflows = Array(1000).fill(null).map((_, i) => ({
      ...mockWorkflow,
      _id: `test_${i}` as any,
      serviceReferenceId: `ref_${i}`,
    }));

    convertLiveDataToDashboard({
      workflows,
      imageJobs: [],
      payments: [],
    });
  });
});

describe('Critical Path Performance', () => {
  bench('Payment validation and formatting', () => {
    // Simulate payment processing critical path
    const amount = 1234.56;
    const cents = Math.round(amount * 100);
    const formatted = formatCurrency(amount);
    const validation = cents > 0 && cents <= 100000000;
    return { cents, formatted, validation };
  });

  bench('Image generation metadata processing', () => {
    // Simulate image generation critical path
    const metadata = {
      prompt: 'A beautiful sunset over mountains',
      style: 'photorealistic',
      resolution: '1024x1024',
      serviceReferenceId: 'ref_123',
    };
    
    const processed = {
      ...metadata,
      timestamp: Date.now(),
      status: 'pending',
    };
    
    return JSON.stringify(processed);
  });

  bench('Dashboard data aggregation', () => {
    // Simulate dashboard aggregation critical path
    const transactions = Array(50).fill(null).map((_, i) => ({
      id: `tx_${i}`,
      status: i % 3 === 0 ? 'completed' : i % 3 === 1 ? 'pending' : 'failed',
      amount: Math.random() * 1000,
      timestamp: Date.now() - Math.random() * 86400000,
    }));

    const stats = {
      total: transactions.length,
      completed: transactions.filter(t => t.status === 'completed').length,
      pending: transactions.filter(t => t.status === 'pending').length,
      failed: transactions.filter(t => t.status === 'failed').length,
      totalAmount: transactions.reduce((sum, t) => sum + t.amount, 0),
    };

    return stats;
  });
});

// Performance thresholds that will be monitored
export const performanceThresholds = {
  'formatCurrency': { maxDuration: 0.1 }, // 0.1ms per operation
  'formatPercentage': { maxDuration: 0.05 },
  'formatRelativeTime': { maxDuration: 0.2 },
  'cn': { maxDuration: 0.05 },
  'convertLiveDataToDashboard - single': { maxDuration: 0.5 },
  'convertLiveDataToDashboard - 100': { maxDuration: 5 },
  'convertLiveDataToDashboard - 1000': { maxDuration: 50 },
  'Payment validation': { maxDuration: 0.2 },
  'Image metadata': { maxDuration: 0.5 },
  'Dashboard aggregation': { maxDuration: 2 },
};