import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SystemMetricsOverview from './SystemMetricsOverview';
import { AgentEcosystemState } from '@/lib/types/dashboard';

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock recharts to avoid chart rendering issues in tests
vi.mock('recharts', () => ({
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
}));

describe('SystemMetricsOverview', () => {
  const mockEcosystemState: AgentEcosystemState = {
    agents: {
      'agent-1': {
        agentId: 'agent-1',
        agentName: 'Test Agent 1',
        agentType: 'primary',
        services: ['content_creation', 'image_generation'],
        specializations: ['social_media'],
        communicationProtocols: ['MCP'],
        authenticationStatus: 'authenticated',
        status: 'online',
        currentWorkload: 65,
        integrationStatus: 'integrated',
        lastHeartbeat: new Date(),
        successRate: 95,
        averageResponseTime: 1500,
        totalTasksCompleted: 10,
      },
      'agent-2': {
        agentId: 'agent-2',
        agentName: 'Test Agent 2',
        agentType: 'payment',
        services: ['payment_processing'],
        specializations: ['transactions'],
        communicationProtocols: ['REST'],
        authenticationStatus: 'authenticated',
        status: 'busy',
        currentWorkload: 80,
        integrationStatus: 'integrated',
        lastHeartbeat: new Date(),
        successRate: 88,
        averageResponseTime: 2000,
        totalTasksCompleted: 5,
      },
    },
    agentConnections: [],
    workflows: {
      'workflow-1': {
        workflowId: 'workflow-1',
        workflowType: 'social_media_creation',
        primaryAgent: 'agent-1',
        participatingAgents: ['agent-1', 'agent-2'],
        currentPhase: 'WORK_IN_PROGRESS' as any,
        phases: [],
        budgetParameters: {
          totalBudget: 500,
          agentFees: [],
          platformFee: 50,
          estimatedCosts: [],
          paymentDistribution: [],
        },
        serviceTerms: {
          deliverables: [],
          qualityStandards: [],
          timeline: {
            startDate: new Date(),
            endDate: new Date(),
            milestones: [],
          },
          revisionPolicy: {
            maxRevisions: 3,
            revisionTimeframe: 24,
          },
        },
        verification: {
          verificationSteps: [],
          overallStatus: 'pending',
        },
        progress: {
          overall: 50,
          phases: [],
          bottlenecks: [],
          estimatedTimeRemaining: 60000,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    communications: [],
    integrations: [],
    systemMetrics: {
      totalAgents: 2,
      activeWorkflows: 1,
      completedWorkflows: 14,
      failedWorkflows: 1,
      totalTransactionVolume: 7500,
      averageWorkflowDuration: 120000,
      systemUptime: 86400000, // 24 hours
      errorRate: 8.5,
    },
    lastUpdated: new Date(),
    connectionStatus: 'connected',
  };

  it('should render system metrics correctly', () => {
    render(<SystemMetricsOverview ecosystemState={mockEcosystemState} isRealTime={true} />);

    // Check if metrics are displayed
    expect(screen.getByText('2')).toBeInTheDocument(); // Total agents
    expect(screen.getByText('1')).toBeInTheDocument(); // Active workflows
    expect(screen.getByText('$75.00')).toBeInTheDocument(); // Total volume
    expect(screen.getByText('91.5%')).toBeInTheDocument(); // Success rate (100 - errorRate)
  });

  it('should show correct number of active agents', () => {
    render(<SystemMetricsOverview ecosystemState={mockEcosystemState} isRealTime={true} />);
    
    // Check for Total Agents text
    expect(screen.getByText('Total Agents')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('should handle empty ecosystem state', () => {
    const emptyState: AgentEcosystemState = {
      agents: {},
      agentConnections: [],
      workflows: {},
      communications: [],
      integrations: [],
      systemMetrics: {
        totalAgents: 0,
        activeWorkflows: 0,
        completedWorkflows: 0,
        failedWorkflows: 0,
        totalTransactionVolume: 0,
        averageWorkflowDuration: 0,
        systemUptime: 0,
        errorRate: 0,
      },
      connectionStatus: 'connected',
      lastUpdated: new Date(),
    };

    render(<SystemMetricsOverview ecosystemState={emptyState} isRealTime={true} />);

    // Multiple zeros will be shown, so we need to be more specific
    const zeros = screen.getAllByText('0');
    expect(zeros.length).toBeGreaterThan(0); // Total agents = 0
    expect(screen.getByText('$0.00')).toBeInTheDocument(); // Total volume
    expect(screen.getByText('100.0%')).toBeInTheDocument(); // Success rate (100 - 0 errorRate)
  });

  it('should show real-time indicator when enabled', () => {
    render(<SystemMetricsOverview ecosystemState={mockEcosystemState} isRealTime={true} />);
    
    expect(screen.getByText('Live data - updates every 5 seconds')).toBeInTheDocument();
  });

  it('should not show real-time indicator when disabled', () => {
    render(<SystemMetricsOverview ecosystemState={mockEcosystemState} isRealTime={false} />);
    
    expect(screen.queryByText('Live data - updates every 5 seconds')).not.toBeInTheDocument();
  });

  it('should render agent and workflow status distributions', () => {
    render(<SystemMetricsOverview ecosystemState={mockEcosystemState} isRealTime={true} />);
    
    // Check for status distribution sections
    expect(screen.getByText('Agent Status Distribution')).toBeInTheDocument();
    expect(screen.getByText('Workflow Status Distribution')).toBeInTheDocument();
    
    // Check for agent statuses
    expect(screen.getByText('online')).toBeInTheDocument();
    expect(screen.getByText('busy')).toBeInTheDocument();
  });

  it('should show offline agents correctly', () => {
    const stateWithOfflineAgent: AgentEcosystemState = {
      ...mockEcosystemState,
      agents: {
        ...mockEcosystemState.agents,
        'agent-3': {
          agentId: 'agent-3',
          agentName: 'Offline Agent',
          agentType: 'primary',
          services: ['content_creation'],
          specializations: ['social_media'],
          communicationProtocols: ['MCP'],
          authenticationStatus: 'authenticated',
          status: 'offline',
          currentWorkload: 0,
          integrationStatus: 'integrated',
          lastHeartbeat: new Date(),
          successRate: 0,
          averageResponseTime: 0,
          totalTasksCompleted: 0,
        },
      },
      systemMetrics: {
        ...mockEcosystemState.systemMetrics,
        totalAgents: 3, // Update total agents count
      },
    };

    render(<SystemMetricsOverview ecosystemState={stateWithOfflineAgent} isRealTime={true} />);
    
    // Should show 3 total agents
    expect(screen.getByText('3')).toBeInTheDocument();
    // Check offline status is shown
    expect(screen.getByText('offline')).toBeInTheDocument();
  });

  it('should format currency values correctly', () => {
    const stateWithLargeValues: AgentEcosystemState = {
      ...mockEcosystemState,
      systemMetrics: {
        ...mockEcosystemState.systemMetrics,
        totalTransactionVolume: 1234567, // $12,345.67
      },
    };

    render(<SystemMetricsOverview ecosystemState={stateWithLargeValues} isRealTime={true} />);
    
    expect(screen.getByText('$12,345.67')).toBeInTheDocument();
  });

  it('should format percentage correctly', () => {
    const stateWithPerfectRate: AgentEcosystemState = {
      ...mockEcosystemState,
      systemMetrics: {
        ...mockEcosystemState.systemMetrics,
        errorRate: 0, // 0% error rate = 100% success rate
      },
    };

    render(<SystemMetricsOverview ecosystemState={stateWithPerfectRate} isRealTime={true} />);
    
    expect(screen.getByText('100.0%')).toBeInTheDocument();
  });
});