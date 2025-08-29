import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import PlaceholderPanel from './PlaceholderPanel';
import { AgentEcosystemState } from '@/lib/types/dashboard';

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

// Mock Lucide icons
vi.mock('lucide-react', () => ({
  Construction: () => <div data-testid="construction-icon">Construction</div>,
  Zap: () => <div data-testid="zap-icon">Zap</div>,
  Star: () => <div data-testid="star-icon">Star</div>,
  ArrowRight: () => <div data-testid="arrow-right-icon">ArrowRight</div>,
  Sparkles: () => <div data-testid="sparkles-icon">Sparkles</div>,
}));

// Helper function to create mock ecosystem state
function createMockEcosystemState(overrides?: Partial<AgentEcosystemState>): AgentEcosystemState {
  return {
    agents: {
      'agent-1': {
        agentId: 'agent-1',
        agentName: 'Test Agent 1',
        agentType: 'primary',
        status: 'offline',
        services: ['capability1'],
        specializations: [],
        communicationProtocols: ['MCP'],
        authenticationStatus: 'authenticated',
        currentWorkload: 0,
        integrationStatus: 'integrated',
        lastHeartbeat: new Date(),
        successRate: 100,
        averageResponseTime: 250,
        totalTasksCompleted: 10,
      },
      'agent-2': {
        agentId: 'agent-2',
        agentName: 'Test Agent 2',
        agentType: 'buyer',
        status: 'busy',
        services: ['capability2'],
        specializations: [],
        communicationProtocols: ['MCP'],
        authenticationStatus: 'authenticated',
        currentWorkload: 50,
        integrationStatus: 'integrated',
        lastHeartbeat: new Date(),
        successRate: 95,
        averageResponseTime: 300,
        totalTasksCompleted: 5,
      },
    },
    agentConnections: [],
    workflows: {
      'workflow-1': {
        workflowId: 'workflow-1',
        workflowType: 'social_media_creation',
        primaryAgent: 'agent-1',
        participatingAgents: ['agent-1'],
        currentPhase: 'request_received' as any,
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
            maxRevisions: 2,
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
          estimatedTimeRemaining: 300000,
        },
        createdAt: new Date(Date.now() - 300000),
        updatedAt: new Date(),
        estimatedCompletion: new Date(Date.now() + 300000),
      },
    },
    communications: [
      {
        messageId: 'msg-1',
        fromAgentId: 'agent-1',
        toAgentId: 'agent-2',
        messageType: 'request',
        protocol: 'MCP',
        payload: {},
        timestamp: new Date(),
        acknowledged: true,
        responseTime: 100,
      },
      {
        messageId: 'msg-2',
        fromAgentId: 'agent-2',
        toAgentId: 'agent-1',
        messageType: 'response',
        protocol: 'MCP',
        payload: {},
        timestamp: new Date(),
        acknowledged: true,
        responseTime: 150,
      },
    ],
    integrations: [
      {
        integrationId: 'integration-1',
        agentId: 'agent-1',
        platform: 'openai',
        apiEndpoint: 'https://api.openai.com',
        authMethod: 'apiKey',
        status: 'connected',
        lastSync: new Date(),
        capabilities: [
          {
            name: 'image_generation',
            version: '1.0',
            description: 'Generate images',
            enabled: true,
            configuration: {},
          },
        ],
      },
    ],
    systemMetrics: {
      totalAgents: 2,
      activeWorkflows: 1,
      completedWorkflows: 0,
      failedWorkflows: 0,
      totalTransactionVolume: 0,
      averageWorkflowDuration: 0,
      systemUptime: 3600000,
      errorRate: 0,
    },
    lastUpdated: new Date(),
    connectionStatus: 'connected',
    ...overrides,
  };
}

describe('PlaceholderPanel', () => {
  const defaultProps = {
    ecosystemState: createMockEcosystemState(),
    isRealTime: false,
    title: 'Test Panel',
    description: 'Test description',
    features: ['Feature 1', 'Feature 2', 'Feature 3'],
    comingSoon: true,
  };

  describe('Rendering', () => {
    it('should render title and description', () => {
      render(<PlaceholderPanel {...defaultProps} />);
      
      expect(screen.getByText('Test Panel')).toBeInTheDocument();
      expect(screen.getByText('Test description')).toBeInTheDocument();
    });

    it('should render Coming Soon badge when comingSoon is true', () => {
      render(<PlaceholderPanel {...defaultProps} comingSoon={true} />);
      
      expect(screen.getByText('Coming Soon - Advanced Features')).toBeInTheDocument();
      expect(screen.getByTestId('sparkles-icon')).toBeInTheDocument();
    });

    it('should not render Coming Soon badge when comingSoon is false', () => {
      render(<PlaceholderPanel {...defaultProps} comingSoon={false} />);
      
      expect(screen.queryByText('Coming Soon - Advanced Features')).not.toBeInTheDocument();
    });

    it('should render all feature cards', () => {
      const features = ['Feature Alpha', 'Feature Beta', 'Feature Gamma'];
      render(<PlaceholderPanel {...defaultProps} features={features} />);
      
      features.forEach(feature => {
        expect(screen.getByText(feature)).toBeInTheDocument();
      });
      
      // Each feature card should have a star icon
      const starIcons = screen.getAllByTestId('star-icon');
      expect(starIcons).toHaveLength(features.length);
    });

    it('should render Construction icon in header', () => {
      render(<PlaceholderPanel {...defaultProps} />);
      
      expect(screen.getByTestId('construction-icon')).toBeInTheDocument();
    });
  });

  describe('System Stats Display', () => {
    it('should display correct agent count', () => {
      const ecosystemState = createMockEcosystemState({
        agents: {
          'agent-1': {} as any,
          'agent-2': {} as any,
          'agent-3': {} as any,
        },
      });
      
      render(<PlaceholderPanel {...defaultProps} ecosystemState={ecosystemState} />);
      
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('Connected Agents')).toBeInTheDocument();
    });

    it('should display correct workflow count', () => {
      const ecosystemState = createMockEcosystemState({
        workflows: {
          'workflow-1': {} as any,
          'workflow-2': {} as any,
        },
      });
      
      render(<PlaceholderPanel {...defaultProps} ecosystemState={ecosystemState} />);
      
      // Find the workflow count by looking for the Active Workflows label and its sibling
      const workflowLabel = screen.getByText('Active Workflows');
      const workflowCount = workflowLabel.parentElement?.querySelector('.text-2xl');
      expect(workflowCount?.textContent).toBe('2');
    });

    it('should display correct communications count', () => {
      const ecosystemState = createMockEcosystemState({
        communications: new Array(5).fill({}).map((_, i) => ({
          messageId: `msg-${i}`,
          fromAgentId: 'agent-1',
          toAgentId: 'agent-2',
          messageType: 'request',
          protocol: 'MCP',
          payload: {},
          timestamp: new Date(),
          acknowledged: true,
          responseTime: 100,
        })),
      });
      
      render(<PlaceholderPanel {...defaultProps} ecosystemState={ecosystemState} />);
      
      // Find the messages count by looking for the Messages Exchanged label and its sibling
      const messagesLabel = screen.getByText('Messages Exchanged');
      const messagesCount = messagesLabel.parentElement?.querySelector('.text-2xl');
      expect(messagesCount?.textContent).toBe('5');
    });

    it('should display correct integrations count', () => {
      const ecosystemState = createMockEcosystemState({
        integrations: new Array(3).fill({}).map((_, i) => ({
          integrationId: `integration-${i}`,
          agentId: 'agent-1',
          platform: 'platform',
          apiEndpoint: 'https://api.example.com',
          authMethod: 'apiKey' as const,
          status: 'connected' as const,
          lastSync: new Date(),
          capabilities: [
            {
              name: 'test',
              version: '1.0',
              description: 'test capability',
              enabled: true,
              configuration: {},
            },
          ],
        })),
      });
      
      render(<PlaceholderPanel {...defaultProps} ecosystemState={ecosystemState} />);
      
      // Find the integrations count by looking for the Platform Integrations label and its sibling
      const integrationsLabel = screen.getByText('Platform Integrations');
      const integrationsCount = integrationsLabel.parentElement?.querySelector('.text-2xl');
      expect(integrationsCount?.textContent).toBe('3');
    });

    it('should handle empty ecosystem state', () => {
      const ecosystemState = createMockEcosystemState({
        agents: {},
        workflows: {},
        communications: [],
        integrations: [],
      });
      
      render(<PlaceholderPanel {...defaultProps} ecosystemState={ecosystemState} />);
      
      // Check each stat individually
      const agentsLabel = screen.getByText('Connected Agents');
      const agentsCount = agentsLabel.parentElement?.querySelector('.text-2xl');
      expect(agentsCount?.textContent).toBe('0');
      
      const workflowsLabel = screen.getByText('Active Workflows');
      const workflowsCount = workflowsLabel.parentElement?.querySelector('.text-2xl');
      expect(workflowsCount?.textContent).toBe('0');
      
      const messagesLabel = screen.getByText('Messages Exchanged');
      const messagesCount = messagesLabel.parentElement?.querySelector('.text-2xl');
      expect(messagesCount?.textContent).toBe('0');
      
      const integrationsLabel = screen.getByText('Platform Integrations');
      const integrationsCount = integrationsLabel.parentElement?.querySelector('.text-2xl');
      expect(integrationsCount?.textContent).toBe('0');
    });
  });

  describe('Real-time Indicator', () => {
    it('should show real-time indicator when isRealTime is true', () => {
      render(<PlaceholderPanel {...defaultProps} isRealTime={true} />);
      
      expect(screen.getByText('System actively running - real data available')).toBeInTheDocument();
      
      // Check for the pulsing green dot
      const dot = screen.getByText('System actively running - real data available').previousElementSibling;
      expect(dot).toHaveClass('bg-green-500', 'animate-pulse');
    });

    it('should not show real-time indicator when isRealTime is false', () => {
      render(<PlaceholderPanel {...defaultProps} isRealTime={false} />);
      
      expect(screen.queryByText('System actively running - real data available')).not.toBeInTheDocument();
    });
  });

  describe('Call to Action', () => {
    it('should render call to action section', () => {
      render(<PlaceholderPanel {...defaultProps} />);
      
      expect(screen.getByText('🚀 Building the Future of AI Agent Collaboration')).toBeInTheDocument();
      expect(screen.getByText(/This panel will showcase advanced/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /View Technical Specifications/i })).toBeInTheDocument();
    });

    it('should include title in description dynamically', () => {
      render(<PlaceholderPanel {...defaultProps} title="Analytics Dashboard" />);
      
      expect(screen.getByText(/analytics dashboard capabilities/)).toBeInTheDocument();
    });

    it('should render arrow icon in button', () => {
      render(<PlaceholderPanel {...defaultProps} />);
      
      const button = screen.getByRole('button', { name: /View Technical Specifications/i });
      const arrowIcon = button.querySelector('[data-testid="arrow-right-icon"]');
      expect(arrowIcon).toBeInTheDocument();
    });
  });

  describe('Feature Cards', () => {
    it('should render placeholder bars in feature cards', () => {
      render(<PlaceholderPanel {...defaultProps} features={['Feature 1']} />);
      
      // Each feature card should have 3 placeholder bars
      const card = screen.getByText('Feature 1').closest('[class*="bg-muted"]');
      const bars = card?.querySelectorAll('[class*="h-2"][class*="bg-muted"][class*="rounded-full"]');
      expect(bars).toHaveLength(3);
    });

    it('should render Preview text and Zap icon in feature cards', () => {
      render(<PlaceholderPanel {...defaultProps} features={['Feature 1']} />);
      
      expect(screen.getByText('Preview')).toBeInTheDocument();
      // There should be Zap icons - one in header, multiple in feature cards
      const zapIcons = screen.getAllByTestId('zap-icon');
      expect(zapIcons.length).toBeGreaterThan(1);
    });

    it('should handle no features gracefully', () => {
      render(<PlaceholderPanel {...defaultProps} features={[]} />);
      
      // Should render without errors
      expect(screen.getByText('Test Panel')).toBeInTheDocument();
      // No feature cards should be rendered
      expect(screen.queryByTestId('star-icon')).not.toBeInTheDocument();
    });
  });

  describe('Style Classes', () => {
    it('should apply correct styling to feature cards', () => {
      render(<PlaceholderPanel {...defaultProps} features={['Feature 1']} />);
      
      // Find the card containing Feature 1 by looking for the border-dashed class
      const featureCard = screen.getByText('Feature 1').closest('.border-dashed');
      expect(featureCard).toBeInTheDocument();
      expect(featureCard).toHaveClass('border-dashed', 'border-2', 'border-muted-foreground/20', 'bg-muted/10');
    });

    it('should apply gradient styling to call to action', () => {
      render(<PlaceholderPanel {...defaultProps} />);
      
      const ctaSection = screen.getByText('🚀 Building the Future of AI Agent Collaboration').parentElement;
      expect(ctaSection).toHaveClass('bg-gradient-to-br', 'from-blue-50', 'to-purple-50');
    });

    it('should apply correct colors to stat numbers', () => {
      render(<PlaceholderPanel {...defaultProps} />);
      
      // Find the Connected Agents label and check its sibling's color
      const agentsLabel = screen.getByText('Connected Agents');
      const agentsCount = agentsLabel.parentElement?.querySelector('.text-2xl');
      expect(agentsCount).toHaveClass('text-blue-600');
      
      // Check other stat colors too
      const workflowsLabel = screen.getByText('Active Workflows');
      const workflowsCount = workflowsLabel.parentElement?.querySelector('.text-2xl');
      expect(workflowsCount).toHaveClass('text-green-600');
      
      const messagesLabel = screen.getByText('Messages Exchanged');
      const messagesCount = messagesLabel.parentElement?.querySelector('.text-2xl');
      expect(messagesCount).toHaveClass('text-purple-600');
      
      const integrationsLabel = screen.getByText('Platform Integrations');
      const integrationsCount = integrationsLabel.parentElement?.querySelector('.text-2xl');
      expect(integrationsCount).toHaveClass('text-orange-600');
    });
  });
});