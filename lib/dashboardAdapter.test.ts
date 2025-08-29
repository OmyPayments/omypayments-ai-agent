import { describe, it, expect } from 'vitest';
import { convertLiveDataToDashboard } from './dashboardAdapter';
import { LiveEcosystemState, MCPConnection, LiveWorkflow, WorkflowStep } from './workflowTracker';

// Helper functions to create valid test data
function createMCPConnection(overrides?: Partial<MCPConnection>): MCPConnection {
  return {
    connectionId: 'conn-1',
    hostName: 'localhost',
    connectedAt: new Date('2025-01-01T00:00:00Z'),
    lastActivity: new Date('2025-01-01T00:01:00Z'),
    status: 'connected',
    toolsUsed: [],
    totalRequests: 0,
    agentType: 'fluxo-image',
    capabilities: [],
    ...overrides,
  };
}

function createLiveWorkflow(overrides?: Partial<LiveWorkflow>): LiveWorkflow {
  return {
    workflowId: 'workflow-1',
    connectionId: 'conn-1',
    workflowType: 'image_generation_with_payment',
    status: 'payment_pending',
    currentPhase: 'payment_initiation',
    jobStatus: 'TASK_REQUESTED',
    amountCents: 500,
    description: 'Test workflow',
    steps: [],
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:01:00Z'),
    ...overrides,
  };
}

function createWorkflowStep(overrides?: Partial<WorkflowStep>): WorkflowStep {
  return {
    stepId: 'step-1',
    stepType: 'payment_initiation',
    timestamp: new Date('2025-01-01T00:00:30Z'),
    details: {},
    status: 'completed',
    ...overrides,
  };
}

function createLiveEcosystemState(overrides?: Partial<LiveEcosystemState>): LiveEcosystemState {
  return {
    mcpConnections: {},
    activeWorkflows: {},
    completedWorkflows: [],
    totalConnections: 0,
    totalWorkflows: 0,
    totalRevenue: 0,
    systemStatus: 'operational',
    lastUpdated: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

describe('dashboardAdapter', () => {
  describe('convertLiveDataToDashboard', () => {
    it('should convert empty live data to dashboard format', () => {
      const liveData = createLiveEcosystemState();

      const result = convertLiveDataToDashboard(liveData);

      expect(result.agents).toEqual({});
      expect(result.workflows).toEqual({});
      expect(result.systemMetrics.totalAgents).toBe(0);
      expect(result.systemMetrics.activeWorkflows).toBe(0);
      expect(result.systemMetrics.completedWorkflows).toBe(0);
      expect(result.systemMetrics.totalTransactionVolume).toBe(0);
      expect(result.connectionStatus).toBe('connected');
    });

    it('should convert MCP connections to agents', () => {
      const liveData = createLiveEcosystemState({
        mcpConnections: {
          'conn-1': createMCPConnection({
            connectionId: 'conn-1',
            agentType: 'fluxo-image',
            status: 'connected',
            capabilities: ['image_generation'],
          }),
          'conn-2': createMCPConnection({
            connectionId: 'conn-2',
            agentType: 'other',
            status: 'disconnected',
            hostName: 'remote-host',
            capabilities: ['data_processing'],
          }),
        },
        totalConnections: 2,
      });

      const result = convertLiveDataToDashboard(liveData);

      expect(Object.keys(result.agents)).toHaveLength(2);
      
      // Check fluxo-image agent
      expect(result.agents['conn-1']).toMatchObject({
        agentId: 'conn-1',
        agentName: 'Fluxo Image Agent',
        agentType: 'primary',
        services: ['image_generation', 'payment_processing'],
        status: 'online',
        currentWorkload: 0,
      });

      // Check other agent type
      expect(result.agents['conn-2']).toMatchObject({
        agentId: 'conn-2',
        agentName: 'remote-host',
        agentType: 'buyer',
        services: ['data_processing'],
        status: 'offline',
      });
    });

    it('should convert active workflows to dashboard format', () => {
      const liveData = createLiveEcosystemState({
        mcpConnections: {
          'conn-1': createMCPConnection({ connectionId: 'conn-1' }),
        },
        activeWorkflows: {
          'workflow-1': createLiveWorkflow({
            workflowId: 'workflow-1',
            description: 'Test image generation',
            paymentLink: 'https://example.com/pay',
            steps: [createWorkflowStep()],
          }),
        },
        totalConnections: 1,
        totalWorkflows: 1,
      });

      const result = convertLiveDataToDashboard(liveData);

      expect(Object.keys(result.workflows)).toHaveLength(1);
      expect(result.workflows['workflow-1']).toMatchObject({
        workflowId: 'workflow-1',
        workflowType: 'social_media_creation',
        primaryAgent: 'conn-1',
        currentPhase: 'budget_establishment',
        budgetParameters: {
          totalBudget: 500,
        },
        progress: {
          overall: 25,
        },
      });
    });

    it('should calculate correct system metrics', () => {
      const liveData = createLiveEcosystemState({
        mcpConnections: {
          'conn-1': createMCPConnection({ connectionId: 'conn-1' }),
        },
        activeWorkflows: {
          'workflow-1': createLiveWorkflow({
            workflowId: 'workflow-1',
            status: 'payment_confirmed',
            jobStatus: 'SERVICE_IN_PROGRESS',
            currentPhase: 'payment_confirmation',
          }),
        },
        completedWorkflows: [
          createLiveWorkflow({
            workflowId: 'workflow-2',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            currentPhase: 'workflow_complete',
            amountCents: 1000,
            description: 'Completed work',
            imageUrl: 'https://example.com/image.jpg',
            completedAt: new Date('2025-01-01T00:05:00Z'),
            updatedAt: new Date('2025-01-01T00:05:00Z'),
          }),
          createLiveWorkflow({
            workflowId: 'workflow-3',
            status: 'failed',
            jobStatus: 'FAILED',
            currentPhase: 'workflow_complete',
            amountCents: 750,
            description: 'Failed work',
            completedAt: new Date('2025-01-01T00:02:00Z'),
            updatedAt: new Date('2025-01-01T00:02:00Z'),
          }),
        ],
        totalConnections: 1,
        totalWorkflows: 3,
        totalRevenue: 1500,
      });

      const result = convertLiveDataToDashboard(liveData);

      expect(result.systemMetrics).toMatchObject({
        totalAgents: 1,
        activeWorkflows: 1,
        completedWorkflows: 2,
        failedWorkflows: 1,
        totalTransactionVolume: 1500,
        errorRate: 33, // 1 failed out of 3 total
      });
    });

    it('should calculate agent workload based on active workflows', () => {
      const liveData = createLiveEcosystemState({
        mcpConnections: {
          'conn-1': createMCPConnection({ connectionId: 'conn-1' }),
        },
        activeWorkflows: {
          'workflow-1': createLiveWorkflow({
            workflowId: 'workflow-1',
            description: 'Test 1',
          }),
          'workflow-2': createLiveWorkflow({
            workflowId: 'workflow-2',
            status: 'image_generating',
            jobStatus: 'IMAGE_GENERATING',
            currentPhase: 'image_generation',
            description: 'Test 2',
          }),
        },
        totalConnections: 1,
        totalWorkflows: 2,
      });

      const result = convertLiveDataToDashboard(liveData);

      // 2 active workflows * 25% = 50% workload
      expect(result.agents['conn-1'].currentWorkload).toBe(50);
    });

    it('should calculate agent success rate correctly', () => {
      const liveData = createLiveEcosystemState({
        mcpConnections: {
          'conn-1': createMCPConnection({ connectionId: 'conn-1' }),
        },
        completedWorkflows: [
          createLiveWorkflow({
            workflowId: 'w1',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            currentPhase: 'workflow_complete',
            description: 'Success 1',
            completedAt: new Date(),
          }),
          createLiveWorkflow({
            workflowId: 'w2',
            status: 'completed',
            jobStatus: 'TASK_COMPLETED',
            currentPhase: 'workflow_complete',
            description: 'Success 2',
            completedAt: new Date(),
          }),
          createLiveWorkflow({
            workflowId: 'w3',
            status: 'failed',
            jobStatus: 'FAILED',
            currentPhase: 'workflow_complete',
            description: 'Failed',
            completedAt: new Date(),
          }),
        ],
        totalConnections: 1,
        totalWorkflows: 3,
        totalRevenue: 1000,
      });

      const result = convertLiveDataToDashboard(liveData);

      // 2 completed out of 3 total = 67% success rate
      expect(result.agents['conn-1'].successRate).toBe(67);
    });

    it('should handle non-operational system status', () => {
      const liveData = createLiveEcosystemState({
        systemStatus: 'degraded',
      });

      const result = convertLiveDataToDashboard(liveData);

      expect(result.connectionStatus).toBe('disconnected');
    });

    it('should include last 10 completed workflows', () => {
      const completedWorkflows = Array.from({ length: 15 }, (_, i) => 
        createLiveWorkflow({
          workflowId: `workflow-${i}`,
          status: 'completed',
          jobStatus: 'TASK_COMPLETED',
          currentPhase: 'workflow_complete',
          description: `Workflow ${i}`,
          completedAt: new Date(),
        })
      );

      const liveData = createLiveEcosystemState({
        completedWorkflows,
        totalWorkflows: 15,
        totalRevenue: 7500,
      });

      const result = convertLiveDataToDashboard(liveData);

      // Should only include last 10 completed workflows
      expect(Object.keys(result.workflows)).toHaveLength(10);
      expect(result.workflows['workflow-14']).toBeDefined();
      expect(result.workflows['workflow-0']).toBeUndefined();
    });

    it('should handle various date formats gracefully', () => {
      const liveData = createLiveEcosystemState({
        mcpConnections: {
          'conn-1': createMCPConnection({
            connectionId: 'conn-1',
            connectedAt: new Date('2025-01-01T00:00:00Z'), // String date
            lastActivity: new Date(1704067200000), // Timestamp
          }),
        },
        activeWorkflows: {
          'workflow-1': createLiveWorkflow({
            workflowId: 'workflow-1',
            createdAt: new Date(), // Valid date
            updatedAt: new Date(), // Valid date
          }),
        },
        totalConnections: 1,
        totalWorkflows: 1,
      });

      const result = convertLiveDataToDashboard(liveData);

      // Should not throw and should have valid dates
      expect(result.agents['conn-1'].lastHeartbeat).toBeInstanceOf(Date);
      expect(result.workflows['workflow-1'].createdAt).toBeInstanceOf(Date);
      expect(result.workflows['workflow-1'].updatedAt).toBeInstanceOf(Date);
    });
  });
});