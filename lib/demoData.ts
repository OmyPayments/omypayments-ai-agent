/**
 * Demo Data Generator for Enhanced Fluxo-V3 Dashboard
 * Provides realistic data for multi-agent ecosystem visualization
 */

import {
  AgentProfile,
  AgentConnection,
  WorkflowInstance,
  AgentCommunication,
  AgentIntegration,
  SystemMetrics,
  AgentEcosystemState,
  DemoScenario,
  SocialMediaWorkflowPhase,
  AgentToAgentWorkflowPhase
} from './types/dashboard'

/**
 * Generate demo agent profiles
 */
export function generateDemoAgents(): Record<string, AgentProfile> {
  const agents: Record<string, AgentProfile> = {
    'claude-orchestrator': {
      agentId: 'claude-orchestrator',
      agentName: 'Claude Strategy Agent',
      agentType: 'primary',
      services: ['workflow_orchestration', 'strategy_planning', 'task_delegation'],
      specializations: ['multi_agent_coordination', 'business_strategy', 'project_management'],
      communicationProtocols: ['MCP', 'REST'],
      authenticationStatus: 'authenticated',
      status: 'online',
      currentWorkload: 65,
      integrationStatus: 'integrated',
      lastHeartbeat: new Date(),
      successRate: 94.2,
      averageResponseTime: 1200,
      totalTasksCompleted: 347
    },
    'gpt-content-creator': {
      agentId: 'gpt-content-creator',
      agentName: 'GPT Content Agent',
      agentType: 'seller',
      services: ['content_creation', 'copywriting', 'social_media_posts'],
      specializations: ['marketing_copy', 'social_media', 'brand_voice'],
      communicationProtocols: ['MCP', 'REST', 'WebSocket'],
      authenticationStatus: 'authenticated',
      status: 'busy',
      currentWorkload: 87,
      integrationStatus: 'integrated',
      lastHeartbeat: new Date(Date.now() - 30000),
      successRate: 96.8,
      averageResponseTime: 2100,
      totalTasksCompleted: 892
    },
    'dalle-image-generator': {
      agentId: 'dalle-image-generator',
      agentName: 'DALL-E Image Agent',
      agentType: 'seller',
      services: ['image_generation', 'visual_design', 'creative_assets'],
      specializations: ['social_media_visuals', 'marketing_graphics', 'illustrations'],
      communicationProtocols: ['MCP', 'REST'],
      authenticationStatus: 'authenticated',
      status: 'online',
      currentWorkload: 42,
      integrationStatus: 'integrated',
      lastHeartbeat: new Date(Date.now() - 15000),
      successRate: 91.5,
      averageResponseTime: 8500,
      totalTasksCompleted: 234
    },
    'verification-agent': {
      agentId: 'verification-agent',
      agentName: 'Quality Verification Agent',
      agentType: 'verification',
      services: ['quality_control', 'content_verification', 'compliance_check'],
      specializations: ['automated_testing', 'quality_metrics', 'brand_compliance'],
      communicationProtocols: ['MCP'],
      authenticationStatus: 'authenticated',
      status: 'online',
      currentWorkload: 23,
      integrationStatus: 'integrated',
      lastHeartbeat: new Date(Date.now() - 5000),
      successRate: 98.7,
      averageResponseTime: 850,
      totalTasksCompleted: 156
    },
    'payment-processor': {
      agentId: 'payment-processor',
      agentName: 'Payment Processing Agent',
      agentType: 'payment',
      services: ['payment_processing', 'transaction_management', 'fee_distribution'],
      specializations: ['cryptocurrency', 'traditional_payments', 'escrow_services'],
      communicationProtocols: ['MCP', 'REST'],
      authenticationStatus: 'authenticated',
      status: 'online',
      currentWorkload: 15,
      integrationStatus: 'integrated',
      lastHeartbeat: new Date(Date.now() - 8000),
      successRate: 99.2,
      averageResponseTime: 450,
      totalTasksCompleted: 789
    },
    'research-specialist': {
      agentId: 'research-specialist',
      agentName: 'Research Specialist Agent',
      agentType: 'seller',
      services: ['market_research', 'data_analysis', 'trend_identification'],
      specializations: ['competitive_analysis', 'consumer_insights', 'industry_trends'],
      communicationProtocols: ['MCP', 'REST'],
      authenticationStatus: 'pending',
      status: 'offline',
      currentWorkload: 0,
      integrationStatus: 'demo_mode',
      lastHeartbeat: new Date(Date.now() - 300000),
      successRate: 88.4,
      averageResponseTime: 3200,
      totalTasksCompleted: 67
    }
  }

  return agents
}

/**
 * Generate demo agent connections
 */
export function generateDemoConnections(): AgentConnection[] {
  return [
    {
      connectionId: 'conn-1',
      sourceAgentId: 'claude-orchestrator',
      targetAgentId: 'gpt-content-creator',
      connectionType: 'MCP',
      status: 'active',
      latency: 45,
      messageCount: 1247,
      lastActivity: new Date(Date.now() - 30000)
    },
    {
      connectionId: 'conn-2',
      sourceAgentId: 'claude-orchestrator',
      targetAgentId: 'dalle-image-generator',
      connectionType: 'MCP',
      status: 'active',
      latency: 67,
      messageCount: 892,
      lastActivity: new Date(Date.now() - 15000)
    },
    {
      connectionId: 'conn-3',
      sourceAgentId: 'verification-agent',
      targetAgentId: 'gpt-content-creator',
      connectionType: 'MCP',
      status: 'active',
      latency: 23,
      messageCount: 456,
      lastActivity: new Date(Date.now() - 60000)
    },
    {
      connectionId: 'conn-4',
      sourceAgentId: 'payment-processor',
      targetAgentId: 'claude-orchestrator',
      connectionType: 'REST',
      status: 'active',
      latency: 89,
      messageCount: 234,
      lastActivity: new Date(Date.now() - 120000)
    },
    {
      connectionId: 'conn-5',
      sourceAgentId: 'research-specialist',
      targetAgentId: 'claude-orchestrator',
      connectionType: 'MCP',
      status: 'inactive',
      latency: 250,
      messageCount: 23,
      lastActivity: new Date(Date.now() - 600000)
    }
  ]
}

/**
 * Generate demo workflows
 */
export function generateDemoWorkflows(): Record<string, WorkflowInstance> {
  const workflows: Record<string, WorkflowInstance> = {
    'social-media-campaign-1': {
      workflowId: 'social-media-campaign-1',
      workflowType: 'social_media_creation',
      primaryAgent: 'claude-orchestrator',
      participatingAgents: ['claude-orchestrator', 'gpt-content-creator', 'dalle-image-generator', 'verification-agent'],
      currentPhase: SocialMediaWorkflowPhase.WORK_IN_PROGRESS,
      phases: [
        {
          phase: SocialMediaWorkflowPhase.REQUEST_RECEIVED,
          status: 'completed',
          startedAt: new Date(Date.now() - 3600000),
          completedAt: new Date(Date.now() - 3540000),
          duration: 60000,
          notes: 'User request for tech startup social media campaign'
        },
        {
          phase: SocialMediaWorkflowPhase.EVALUATING_REQUEST,
          status: 'completed',
          startedAt: new Date(Date.now() - 3540000),
          completedAt: new Date(Date.now() - 3480000),
          duration: 60000,
          notes: 'Analysis complete: Need 5 posts, 3 images, $50 budget'
        },
        {
          phase: SocialMediaWorkflowPhase.BUDGET_ESTABLISHMENT,
          status: 'completed',
          startedAt: new Date(Date.now() - 3480000),
          completedAt: new Date(Date.now() - 3420000),
          duration: 60000,
          notes: 'Budget approved and distributed among agents'
        },
        {
          phase: SocialMediaWorkflowPhase.AGENT_SELECTION,
          status: 'completed',
          startedAt: new Date(Date.now() - 3420000),
          completedAt: new Date(Date.now() - 3360000),
          duration: 60000,
          notes: 'Selected GPT for content and DALL-E for images'
        },
        {
          phase: SocialMediaWorkflowPhase.TASK_DELEGATION,
          status: 'completed',
          startedAt: new Date(Date.now() - 3360000),
          completedAt: new Date(Date.now() - 3300000),
          duration: 60000,
          notes: 'Tasks assigned with clear specifications'
        },
        {
          phase: SocialMediaWorkflowPhase.WORK_IN_PROGRESS,
          status: 'active',
          startedAt: new Date(Date.now() - 3300000),
          notes: 'Content creation 80% complete, images 60% complete'
        },
        {
          phase: SocialMediaWorkflowPhase.WORK_VERIFICATION,
          status: 'pending'
        },
        {
          phase: SocialMediaWorkflowPhase.PAYMENT_DISTRIBUTION,
          status: 'pending'
        },
        {
          phase: SocialMediaWorkflowPhase.WORKFLOW_COMPLETION,
          status: 'pending'
        }
      ],
      budgetParameters: {
        totalBudget: 5000,
        agentFees: [
          { agentId: 'gpt-content-creator', baseRate: 2000, performanceBonus: 200 },
          { agentId: 'dalle-image-generator', baseRate: 2500, performanceBonus: 250 },
          { agentId: 'verification-agent', baseRate: 200 }
        ],
        platformFee: 100,
        estimatedCosts: [
          { service: 'content_creation', provider: 'OpenAI', estimatedCost: 800, confidence: 95 },
          { service: 'image_generation', provider: 'DALL-E', estimatedCost: 1200, confidence: 90 }
        ],
        paymentDistribution: [
          { agentId: 'gpt-content-creator', amount: 2200, paymentStatus: 'pending', paymentMethod: 'crypto' },
          { agentId: 'dalle-image-generator', amount: 2750, paymentStatus: 'pending', paymentMethod: 'crypto' },
          { agentId: 'verification-agent', amount: 200, paymentStatus: 'pending', paymentMethod: 'crypto' }
        ]
      },
      serviceTerms: {
        deliverables: [
          {
            id: 'del-1',
            name: '5 Social Media Posts',
            description: 'Engaging content for tech startup audience',
            format: 'text',
            requiredBy: new Date(Date.now() + 1800000),
            status: 'in_progress'
          },
          {
            id: 'del-2',
            name: '3 Marketing Images',
            description: 'Visual assets matching brand guidelines',
            format: 'image/png',
            requiredBy: new Date(Date.now() + 3600000),
            status: 'in_progress'
          }
        ],
        qualityStandards: [
          { metric: 'engagement_score', threshold: 85, description: 'Expected social media engagement rate' },
          { metric: 'brand_compliance', threshold: 95, description: 'Adherence to brand guidelines' }
        ],
        timeline: {
          startDate: new Date(Date.now() - 3600000),
          endDate: new Date(Date.now() + 1800000),
          milestones: [
            {
              id: 'mil-1',
              name: 'Content Draft Complete',
              dueDate: new Date(Date.now() + 900000),
              status: 'pending',
              dependencies: []
            }
          ]
        },
        revisionPolicy: {
          maxRevisions: 2,
          revisionTimeframe: 24,
          revisionFee: 500
        }
      },
      verification: {
        verificationSteps: [
          {
            stepId: 'ver-1',
            name: 'Content Quality Check',
            description: 'Automated quality assessment',
            status: 'pending',
            automatedCheck: true
          },
          {
            stepId: 'ver-2',
            name: 'Brand Compliance Review',
            description: 'Manual brand guideline verification',
            status: 'pending',
            automatedCheck: false
          }
        ],
        overallStatus: 'pending'
      },
      progress: {
        overall: 75,
        phases: [
          { phase: SocialMediaWorkflowPhase.WORK_IN_PROGRESS, progress: 75, blockers: [] }
        ],
        bottlenecks: [],
        estimatedTimeRemaining: 1800000
      },
      createdAt: new Date(Date.now() - 3600000),
      updatedAt: new Date(Date.now() - 300000),
      estimatedCompletion: new Date(Date.now() + 1800000)
    },

    'agent-to-agent-research': {
      workflowId: 'agent-to-agent-research',
      workflowType: 'agent_to_agent_payment',
      primaryAgent: 'gpt-content-creator',
      participatingAgents: ['gpt-content-creator', 'research-specialist'],
      currentPhase: AgentToAgentWorkflowPhase.TERMS_NEGOTIATION,
      phases: [
        {
          phase: AgentToAgentWorkflowPhase.INITIAL_CONTACT,
          status: 'completed',
          startedAt: new Date(Date.now() - 1800000),
          completedAt: new Date(Date.now() - 1740000),
          duration: 60000,
          notes: 'Research specialist contacted for market analysis'
        },
        {
          phase: AgentToAgentWorkflowPhase.TERMS_NEGOTIATION,
          status: 'active',
          startedAt: new Date(Date.now() - 1740000),
          notes: 'Negotiating scope and pricing for research deliverables'
        }
      ],
      budgetParameters: {
        totalBudget: 1500,
        agentFees: [
          { agentId: 'research-specialist', baseRate: 1200, performanceBonus: 150 }
        ],
        platformFee: 50,
        estimatedCosts: [],
        paymentDistribution: [
          { agentId: 'research-specialist', amount: 1350, paymentStatus: 'pending', paymentMethod: 'crypto' }
        ]
      },
      serviceTerms: {
        deliverables: [
          {
            id: 'del-3',
            name: 'Market Research Report',
            description: 'Comprehensive analysis of target market',
            format: 'PDF',
            requiredBy: new Date(Date.now() + 7200000),
            status: 'pending'
          }
        ],
        qualityStandards: [
          { metric: 'data_accuracy', threshold: 90, description: 'Accuracy of research data' }
        ],
        timeline: {
          startDate: new Date(Date.now() - 1800000),
          endDate: new Date(Date.now() + 7200000),
          milestones: []
        },
        revisionPolicy: {
          maxRevisions: 1,
          revisionTimeframe: 48
        }
      },
      verification: {
        verificationSteps: [],
        overallStatus: 'pending'
      },
      progress: {
        overall: 15,
        phases: [
          { phase: AgentToAgentWorkflowPhase.TERMS_NEGOTIATION, progress: 60, blockers: ['pricing_disagreement'] }
        ],
        bottlenecks: [
          {
            agentId: 'research-specialist',
            issue: 'Offline for negotiations',
            severity: 'medium',
            estimatedDelay: 3600000
          }
        ],
        estimatedTimeRemaining: 9000000
      },
      createdAt: new Date(Date.now() - 1800000),
      updatedAt: new Date(Date.now() - 600000),
      estimatedCompletion: new Date(Date.now() + 7200000)
    }
  }

  return workflows
}

/**
 * Generate demo communications
 */
export function generateDemoCommunications(): AgentCommunication[] {
  return [
    {
      messageId: 'msg-1',
      fromAgentId: 'claude-orchestrator',
      toAgentId: 'gpt-content-creator',
      workflowId: 'social-media-campaign-1',
      messageType: 'request',
      protocol: 'MCP',
      payload: { action: 'create_content', specifications: { posts: 5, tone: 'professional' } },
      timestamp: new Date(Date.now() - 300000),
      acknowledged: true,
      responseTime: 1200
    },
    {
      messageId: 'msg-2',
      fromAgentId: 'gpt-content-creator',
      toAgentId: 'claude-orchestrator',
      workflowId: 'social-media-campaign-1',
      messageType: 'response',
      protocol: 'MCP',
      payload: { status: 'in_progress', completion: 80 },
      timestamp: new Date(Date.now() - 120000),
      acknowledged: true,
      responseTime: 850
    },
    {
      messageId: 'msg-3',
      fromAgentId: 'claude-orchestrator',
      toAgentId: 'dalle-image-generator',
      workflowId: 'social-media-campaign-1',
      messageType: 'request',
      protocol: 'MCP',
      payload: { action: 'generate_images', count: 3, style: 'modern_tech' },
      timestamp: new Date(Date.now() - 600000),
      acknowledged: true,
      responseTime: 2100
    }
  ]
}

/**
 * Generate demo integrations
 */
export function generateDemoIntegrations(): AgentIntegration[] {
  return [
    {
      integrationId: 'int-1',
      agentId: 'gpt-content-creator',
      platform: 'OpenAI',
      apiEndpoint: 'https://api.openai.com/v1',
      authMethod: 'apiKey',
      status: 'connected',
      lastSync: new Date(Date.now() - 30000),
      capabilities: [
        {
          name: 'text_generation',
          version: '1.0',
          description: 'Advanced text generation capabilities',
          enabled: true,
          configuration: { model: 'gpt-4', max_tokens: 2000 }
        }
      ]
    },
    {
      integrationId: 'int-2',
      agentId: 'dalle-image-generator',
      platform: 'OpenAI',
      apiEndpoint: 'https://api.openai.com/v1',
      authMethod: 'apiKey',
      status: 'connected',
      lastSync: new Date(Date.now() - 60000),
      capabilities: [
        {
          name: 'image_generation',
          version: '3.0',
          description: 'DALL-E 3 image generation',
          enabled: true,
          configuration: { model: 'dall-e-3', size: '1024x1024' }
        }
      ]
    }
  ]
}

/**
 * Generate demo system metrics
 */
export function generateDemoSystemMetrics(): SystemMetrics {
  return {
    totalAgents: 6,
    activeWorkflows: 2,
    completedWorkflows: 47,
    failedWorkflows: 3,
    totalTransactionVolume: 234750,
    averageWorkflowDuration: 5400000,
    systemUptime: 2592000000,
    errorRate: 2.1
  }
}

/**
 * Generate complete demo ecosystem state
 */
export function generateDemoEcosystemState(): AgentEcosystemState {
  return {
    agents: generateDemoAgents(),
    agentConnections: generateDemoConnections(),
    workflows: generateDemoWorkflows(),
    communications: generateDemoCommunications(),
    integrations: generateDemoIntegrations(),
    systemMetrics: generateDemoSystemMetrics(),
    lastUpdated: new Date(),
    connectionStatus: 'connected'
  }
}

/**
 * Generate demo scenarios for investor presentations
 */
export function generateDemoScenarios(): DemoScenario[] {
  return [
    {
      scenarioId: 'scenario-1',
      name: 'Social Media Campaign Creation',
      description: 'Complete workflow for creating a tech startup social media campaign',
      type: 'social_media_creation',
      participants: ['claude-orchestrator', 'gpt-content-creator', 'dalle-image-generator', 'verification-agent'],
      duration: 3600000,
      phases: [
        {
          phase: SocialMediaWorkflowPhase.REQUEST_RECEIVED,
          duration: 60000,
          events: [
            {
              timestamp: 0,
              type: 'agent_action',
              agentId: 'claude-orchestrator',
              description: 'Received user request for social media campaign',
              data: { request_type: 'social_media', budget: 5000 }
            }
          ],
          automatedProgress: true
        },
        {
          phase: SocialMediaWorkflowPhase.BUDGET_ESTABLISHMENT,
          duration: 120000,
          events: [
            {
              timestamp: 30000,
              type: 'agent_action',
              agentId: 'claude-orchestrator',
              description: 'Analyzing budget requirements',
              data: { analysis: 'budget_breakdown' }
            },
            {
              timestamp: 90000,
              type: 'payment',
              description: 'Budget allocated and escrowed',
              data: { amount: 5000, status: 'escrowed' }
            }
          ],
          automatedProgress: true
        }
      ],
      outcomes: [
        {
          metric: 'Time to Complete',
          value: 55,
          description: 'Minutes to complete full campaign',
          positive: true
        },
        {
          metric: 'Agent Efficiency',
          value: 94.2,
          description: 'Overall agent performance score',
          positive: true
        },
        {
          metric: 'Cost Savings',
          value: 67,
          description: 'Percentage saved vs traditional methods',
          positive: true
        }
      ]
    },
    {
      scenarioId: 'scenario-2',
      name: 'Agent-to-Agent Direct Transaction',
      description: 'Direct collaboration between agents for specialized services',
      type: 'agent_to_agent_payment',
      participants: ['gpt-content-creator', 'research-specialist'],
      duration: 7200000,
      phases: [
        {
          phase: AgentToAgentWorkflowPhase.INITIAL_CONTACT,
          duration: 300000,
          events: [
            {
              timestamp: 0,
              type: 'communication',
              agentId: 'gpt-content-creator',
              description: 'Initiated contact for research services',
              data: { service_needed: 'market_research' }
            }
          ],
          automatedProgress: false
        }
      ],
      outcomes: [
        {
          metric: 'Network Effect',
          value: 156,
          description: 'Percentage increase in agent collaboration',
          positive: true
        },
        {
          metric: 'Service Quality',
          value: 91.8,
          description: 'Quality score for specialized services',
          positive: true
        }
      ]
    }
  ]
}

/**
 * Update demo data to simulate real-time changes
 */
export function updateDemoData(currentState: AgentEcosystemState): AgentEcosystemState {
  const updatedState = { ...currentState }
  
  // Simulate agent workload changes
  Object.values(updatedState.agents).forEach(agent => {
    if (agent.status === 'online' || agent.status === 'busy') {
      agent.currentWorkload = Math.max(0, Math.min(100, 
        agent.currentWorkload + (Math.random() - 0.5) * 10
      ))
      agent.lastHeartbeat = new Date()
    }
  })
  
  // Simulate workflow progress
  Object.values(updatedState.workflows).forEach(workflow => {
    if (workflow.progress.overall < 100) {
      workflow.progress.overall = Math.min(100, 
        workflow.progress.overall + Math.random() * 2
      )
      workflow.updatedAt = new Date()
    }
  })
  
  // Update system metrics
  updatedState.systemMetrics = {
    ...updatedState.systemMetrics,
    systemUptime: updatedState.systemMetrics.systemUptime + 5000,
    errorRate: Math.max(0, updatedState.systemMetrics.errorRate + (Math.random() - 0.5) * 0.1)
  }
  
  updatedState.lastUpdated = new Date()
  
  return updatedState
} 