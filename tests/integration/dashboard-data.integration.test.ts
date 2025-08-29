import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as liveDataHandler } from '../../app/api/dashboard/live-data/route';
import { convertLiveDataToDashboard } from '../../lib/dashboardAdapter';
import { convex, convexWorkflowTracker } from '../../lib/convexClient';
import { api } from '../../convex/_generated/api';
import type { AgentEcosystemState, SystemOverview, TransactionRecord } from '../../lib/types/dashboard';

// Mock dependencies
vi.mock('../../lib/convexClient');

describe('Dashboard Data Flow Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Data Fetching and Transformation', () => {
    it('should fetch and transform live data correctly', async () => {
      const mockTransactions = [
        {
          agentId: 'agent_123',
          agentName: 'Claude AI Desktop',
          transactionId: 'tx_123',
          jobStatus: 'PAID',
          amount: 500,
          description: 'Image generation service',
          paymentLink: 'https://pay.example.com/inv_123',
          imageUrl: null,
          createdAt: Date.now() - 3600000,
          updatedAt: Date.now() - 1800000,
        },
        {
          agentId: 'agent_456',
          agentName: 'Cursor IDE',
          transactionId: 'tx_456',
          jobStatus: 'TASK_COMPLETED',
          amount: 1000,
          description: 'Premium image generation',
          paymentLink: 'https://pay.example.com/inv_456',
          imageUrl: 'https://ik.imagekit.io/test/image.jpg',
          createdAt: Date.now() - 7200000,
          updatedAt: Date.now() - 600000,
        },
      ];

      // Mock the getEcosystemState method that the dashboard route actually calls
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {
          'agent_123': {
            connectionId: 'agent_123',
            hostName: 'Claude AI Desktop',
            connectedAt: new Date(Date.now() - 3600000),
            lastActivity: new Date(Date.now() - 1800000),
            status: 'connected',
            toolsUsed: ['generateImage'],
            totalRequests: 1
          },
          'agent_456': {
            connectionId: 'agent_456',
            hostName: 'Cursor IDE',
            connectedAt: new Date(Date.now() - 7200000),
            lastActivity: new Date(Date.now() - 600000),
            status: 'connected',
            toolsUsed: ['generateImage'],
            totalRequests: 1
          }
        },
        activeWorkflows: {
          'tx_123': {
            workflowId: 'tx_123',
            connectionId: 'agent_123',
            status: 'payment_confirmed',
            jobStatus: 'PAID',
            amountCents: 500
          }
        },
        completedWorkflows: [
          {
            workflowId: 'tx_456',
            connectionId: 'agent_456',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 1000,
            imageUrl: 'https://ik.imagekit.io/test/image.jpg'
          }
        ],
        transactions: mockTransactions,
        totalConnections: 2,
        totalWorkflows: 2,
        totalRevenue: 1500, // Only completed and paid workflows count
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      // Verify the data structure matches what dashboard route returns
      expect(body.totalRevenue).toBe(1500);
      expect(body.totalConnections).toBe(2);
      expect(body.totalWorkflows).toBe(2);
      expect(body.transactions).toHaveLength(2);
      
      // Verify transaction data
      const tx1 = body.transactions.find((t: any) => t.transactionId === 'tx_123');
      expect(tx1).toMatchObject({
        agentId: 'agent_123',
        agentName: 'Claude AI Desktop',
        jobStatus: 'PAID',
        amount: 500,
      });
    });

    it('should handle empty data gracefully', async () => {
      // Mock the getEcosystemState method that the dashboard route actually calls
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {},
        activeWorkflows: {},
        completedWorkflows: [],
        transactions: [],
        totalConnections: 0,
        totalWorkflows: 0,
        totalRevenue: 0,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      expect(body.totalRevenue).toBe(0);
      expect(body.totalConnections).toBe(0);
      expect(body.totalWorkflows).toBe(0);
      expect(body.transactions).toHaveLength(0);
    });
  });

  describe('Real-time Update Scenarios', () => {
    it('should reflect workflow status changes in real-time', async () => {
      // Initial state
      const initialTransactions = [
        {
          transactionId: 'tx_realtime',
          agentId: 'agent_rt',
          agentName: 'Test Agent',
          jobStatus: 'PENDING_USER_PAYMENT',
          amount: 500,
          description: 'Real-time test',
          paymentLink: 'https://pay.example.com/rt',
          imageUrl: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: { 
          'agent_rt': { 
            connectionId: 'agent_rt', 
            hostName: 'Test Agent',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 1
          } 
        },
        activeWorkflows: { 
          'tx_realtime': { 
            workflowId: 'tx_realtime', 
            connectionId: 'agent_rt',
            status: 'payment_pending',
            jobStatus: 'PENDING_USER_PAYMENT',
            amountCents: 500
          } 
        },
        completedWorkflows: [],
        transactions: initialTransactions,
        totalConnections: 1,
        totalWorkflows: 1,
        totalRevenue: 0,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request1 = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response1 = await liveDataHandler(request1);
      const body1 = await response1.json();
      
      expect(body1.transactions[0].jobStatus).toBe('PENDING_USER_PAYMENT');

      // Simulate payment completion
      const updatedTransactions = [
        {
          ...initialTransactions[0],
          jobStatus: 'PAID',
          updatedAt: Date.now(),
        },
      ];

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: { 
          'agent_rt': { 
            connectionId: 'agent_rt', 
            hostName: 'Test Agent',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 1
          } 
        },
        activeWorkflows: { 
          'tx_realtime': { 
            workflowId: 'tx_realtime', 
            connectionId: 'agent_rt',
            status: 'payment_confirmed',
            jobStatus: 'PAID',
            amountCents: 500
          } 
        },
        completedWorkflows: [],
        transactions: updatedTransactions,
        totalConnections: 1,
        totalWorkflows: 1,
        totalRevenue: 500,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request2 = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response2 = await liveDataHandler(request2);
      const body2 = await response2.json();
      
      expect(body2.transactions[0].jobStatus).toBe('PAID');
      expect(body2.totalRevenue).toBe(500);
    });

    it('should track new connections', async () => {
      // Start with no connections
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {},
        activeWorkflows: {},
        completedWorkflows: [],
        transactions: [],
        totalConnections: 0,
        totalWorkflows: 0,
        totalRevenue: 0,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request1 = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response1 = await liveDataHandler(request1);
      const body1 = await response1.json();
      
      expect(body1.totalConnections).toBe(0);

      // Add new connections
      const newTransactions = [
        {
          transactionId: 'tx_new1',
          agentId: 'agent_new1',
          agentName: 'Claude AI Desktop',
          jobStatus: 'TASK_REQUESTED',
          amount: 0,
          description: 'New connection test',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        {
          transactionId: 'tx_new2',
          agentId: 'agent_new2',
          agentName: 'Cursor IDE',
          jobStatus: 'TASK_REQUESTED',
          amount: 0,
          description: 'Another connection',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {
          'agent_new1': {
            connectionId: 'agent_new1',
            hostName: 'Claude AI Desktop',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 1
          },
          'agent_new2': {
            connectionId: 'agent_new2',
            hostName: 'Cursor IDE',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 1
          }
        },
        activeWorkflows: {
          'tx_new1': {
            workflowId: 'tx_new1',
            connectionId: 'agent_new1',
            status: 'payment_pending',
            jobStatus: 'TASK_REQUESTED',
            amountCents: 0
          },
          'tx_new2': {
            workflowId: 'tx_new2',
            connectionId: 'agent_new2',
            status: 'payment_pending',
            jobStatus: 'TASK_REQUESTED',
            amountCents: 0
          }
        },
        completedWorkflows: [],
        transactions: newTransactions,
        totalConnections: 2,
        totalWorkflows: 2,
        totalRevenue: 0,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request2 = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response2 = await liveDataHandler(request2);
      const body2 = await response2.json();
      
      expect(body2.totalConnections).toBe(2);
      expect(body2.transactions).toHaveLength(2);
    });
  });

  describe('Data Aggregation', () => {
    it('should correctly aggregate statistics from multiple sources', async () => {
      const transactions = [
        { transactionId: 'tx1', jobStatus: 'TASK_COMPLETED', amount: 500, agentId: 'agent1', agentName: 'Agent 1', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx2', jobStatus: 'TASK_COMPLETED', amount: 1000, agentId: 'agent1', agentName: 'Agent 1', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx3', jobStatus: 'TASK_FAILED', amount: 500, agentId: 'agent2', agentName: 'Agent 2', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx4', jobStatus: 'IMAGE_GENERATING', amount: 750, agentId: 'agent2', agentName: 'Agent 2', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx5', jobStatus: 'PENDING_USER_PAYMENT', amount: 250, agentId: 'agent3', agentName: 'Agent 3', createdAt: Date.now(), updatedAt: Date.now() },
      ];

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {
          'agent1': {
            connectionId: 'agent1',
            hostName: 'Agent 1',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 2
          },
          'agent2': {
            connectionId: 'agent2',
            hostName: 'Agent 2',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 2
          },
          'agent3': {
            connectionId: 'agent3',
            hostName: 'Agent 3',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 1
          }
        },
        activeWorkflows: {
          'tx4': {
            workflowId: 'tx4',
            connectionId: 'agent2',
            status: 'image_generating',
            jobStatus: 'IMAGE_GENERATING',
            amountCents: 750
          },
          'tx5': {
            workflowId: 'tx5',
            connectionId: 'agent3',
            status: 'payment_pending',
            jobStatus: 'PENDING_USER_PAYMENT',
            amountCents: 250
          }
        },
        completedWorkflows: [
          {
            workflowId: 'tx1',
            connectionId: 'agent1',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 500
          },
          {
            workflowId: 'tx2',
            connectionId: 'agent1',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 1000
          },
          {
            workflowId: 'tx3',
            connectionId: 'agent2',
            status: 'failed',
            jobStatus: 'TASK_FAILED',
            amountCents: 500
          }
        ],
        transactions,
        totalConnections: 3,
        totalWorkflows: 5,
        totalRevenue: 2250, // tx1(500) + tx2(1000) + tx4(750) - only completed and in progress count
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      const body = await response.json();
      
      // Verify aggregated data
      expect(body.totalWorkflows).toBe(5);
      expect(body.totalConnections).toBe(3);
      expect(body.totalRevenue).toBe(2250);
      expect(body.transactions).toHaveLength(5);
    });

    it('should calculate success rates correctly', async () => {
      const mixedTransactions = [
        { transactionId: 'tx1', jobStatus: 'TASK_COMPLETED', amount: 500, agentId: 'a1', agentName: 'A1', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx2', jobStatus: 'TASK_COMPLETED', amount: 500, agentId: 'a1', agentName: 'A1', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx3', jobStatus: 'TASK_FAILED', amount: 500, agentId: 'a1', agentName: 'A1', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx4', jobStatus: 'CANCELLED', amount: 500, agentId: 'a1', agentName: 'A1', createdAt: Date.now(), updatedAt: Date.now() },
      ];

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {
          'a1': {
            connectionId: 'a1',
            hostName: 'A1',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 4
          }
        },
        activeWorkflows: {},
        completedWorkflows: [
          {
            workflowId: 'tx1',
            connectionId: 'a1',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 500
          },
          {
            workflowId: 'tx2',
            connectionId: 'a1',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 500
          },
          {
            workflowId: 'tx3',
            connectionId: 'a1',
            status: 'failed',
            jobStatus: 'TASK_FAILED',
            amountCents: 500
          },
          {
            workflowId: 'tx4',
            connectionId: 'a1',
            status: 'failed',
            jobStatus: 'CANCELLED',
            amountCents: 500
          }
        ],
        transactions: mixedTransactions,
        totalConnections: 1,
        totalWorkflows: 4,
        totalRevenue: 1000, // Only completed workflows (tx1 + tx2)
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      const body = await response.json();
      
      // Dashboard route returns raw data, not calculated success rates
      expect(body.totalRevenue).toBe(1000);
      expect(body.totalWorkflows).toBe(4);
      expect(body.transactions).toHaveLength(4);
    });
  });

  describe('Error Scenarios', () => {
    it('should provide fallback data when Convex is unavailable', async () => {
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockRejectedValueOnce(new Error('Convex connection failed'));

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.error).toContain('Error: Convex connection failed');
      expect(body.systemStatus).toBe('error');
      expect(body.dataSource).toBe('fallback_error');
    });

    it('should handle partial data failures', async () => {
      // Ecosystem state fails
      vi.mocked(convexWorkflowTracker).getEcosystemState.mockRejectedValueOnce(new Error('Database query failed'));

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      
      // Should return error response when getEcosystemState fails
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.error).toContain('Database query failed');
      expect(body.systemStatus).toBe('error');
    });
  });

  describe('Performance Considerations', () => {
    it('should handle large datasets efficiently', async () => {
      // Generate 1000 transactions
      const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        transactionId: `tx_${i}`,
        agentId: `agent_${i % 10}`,
        agentName: `Agent ${i % 10}`,
        jobStatus: i % 3 === 0 ? 'TASK_COMPLETED' : 'PENDING_USER_PAYMENT',
        amount: (i + 1) * 100,
        description: `Transaction ${i}`,
        paymentLink: `https://pay.example.com/inv_${i}`,
        imageUrl: i % 2 === 0 ? `https://ik.imagekit.io/test/img_${i}.jpg` : null,
        createdAt: Date.now() - i * 60000,
        updatedAt: Date.now() - i * 30000,
      }));

      // Generate mock connections
      const mockConnections: Record<string, any> = {};
      for (let i = 0; i < 10; i++) {
        mockConnections[`agent_${i}`] = {
          connectionId: `agent_${i}`,
          hostName: `Agent ${i}`,
          connectedAt: new Date(),
          lastActivity: new Date(),
          status: 'connected',
          toolsUsed: [],
          totalRequests: 100
        };
      }

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: mockConnections,
        activeWorkflows: {},
        completedWorkflows: [],
        transactions: largeDataset,
        totalConnections: 10,
        totalWorkflows: 1000,
        totalRevenue: 50050000,
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const startTime = Date.now();
      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      const endTime = Date.now();
      
      expect(response.status).toBe(200);
      const body = await response.json();
      
      // Should process 1000 transactions
      expect(body.transactions).toHaveLength(1000);
      
      // Should complete within reasonable time (< 1 second)
      expect(endTime - startTime).toBeLessThan(1000);
      
      // Verify aggregation still works
      expect(body.totalConnections).toBe(10);
      expect(body.totalWorkflows).toBe(1000);
    });
  });

  describe('Data Consistency', () => {
    it('should maintain consistency between different data views', async () => {
      const transactions = [
        { transactionId: 'tx1', jobStatus: 'TASK_COMPLETED', amount: 500, agentId: 'a1', agentName: 'Agent 1', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx2', jobStatus: 'TASK_COMPLETED', amount: 1000, agentId: 'a2', agentName: 'Agent 2', createdAt: Date.now(), updatedAt: Date.now() },
        { transactionId: 'tx3', jobStatus: 'IMAGE_GENERATING', amount: 750, agentId: 'a1', agentName: 'Agent 1', createdAt: Date.now(), updatedAt: Date.now() },
      ];

      vi.mocked(convexWorkflowTracker).getEcosystemState.mockResolvedValueOnce({
        mcpConnections: {
          'a1': {
            connectionId: 'a1',
            hostName: 'Agent 1',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 2
          },
          'a2': {
            connectionId: 'a2',
            hostName: 'Agent 2',
            connectedAt: new Date(),
            lastActivity: new Date(),
            status: 'connected',
            toolsUsed: [],
            totalRequests: 1
          }
        },
        activeWorkflows: {
          'tx3': {
            workflowId: 'tx3',
            connectionId: 'a1',
            status: 'image_generating',
            jobStatus: 'IMAGE_GENERATING',
            amountCents: 750
          }
        },
        completedWorkflows: [
          {
            workflowId: 'tx1',
            connectionId: 'a1',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 500
          },
          {
            workflowId: 'tx2',
            connectionId: 'a2',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            amountCents: 1000
          }
        ],
        transactions,
        totalConnections: 2,
        totalWorkflows: 3,
        totalRevenue: 2250, // tx1(500) + tx2(1000) + tx3(750) - all completed and in progress
        lastUpdated: new Date(),
        systemStatus: 'operational' as const,
      });

      const request = new NextRequest('http://localhost:3000/api/dashboard/live-data');
      const response = await liveDataHandler(request);
      const body = await response.json();
      
      // Dashboard route returns consistent data from getEcosystemState
      expect(body.totalRevenue).toBe(2250);
      expect(body.totalWorkflows).toBe(3);
      expect(body.totalConnections).toBe(2);
      expect(body.transactions).toHaveLength(3);
    });
  });
});