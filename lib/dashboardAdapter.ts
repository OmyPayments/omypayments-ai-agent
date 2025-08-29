/**
 * Convert live workflow tracker data to dashboard-compatible format
 * Maps real MCP connections and workflows to dashboard state
 */

import { AgentEcosystemState, AgentProfile, WorkflowInstance, WorkflowPhase, WorkflowPhaseStatus } from './types/dashboard';
import { LiveEcosystemState, MCPConnection, LiveWorkflow } from './workflowTracker';

export function convertLiveDataToDashboard(liveData: LiveEcosystemState): AgentEcosystemState {
  // Helper function to ensure Date objects
  const ensureDate = (dateValue: Date | string | number | unknown): Date => {
    if (dateValue instanceof Date) {
      return dateValue;
    }
    if (typeof dateValue === 'string' || typeof dateValue === 'number') {
      const parsed = new Date(dateValue);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    }
    return new Date(); // Fallback to current date
  };

  // Convert MCP connections to dashboard agents (focusing on fluxo-image agents)
  const agents: Record<string, AgentProfile> = {};
  
  Object.values(liveData.mcpConnections).forEach((connection: MCPConnection) => {
    // Create agent profile for each MCP connection
    agents[connection.connectionId] = {
      agentId: connection.connectionId,
      agentName: connection.agentType === 'fluxo-image' ? 'Fluxo Image Agent' : connection.hostName,
      agentType: connection.agentType === 'fluxo-image' ? 'primary' : 'buyer',
      
      // Services based on agent type
      services: connection.agentType === 'fluxo-image' 
        ? ['image_generation', 'payment_processing'] 
        : connection.capabilities || ['general_interaction'],
      specializations: connection.agentType === 'fluxo-image' 
        ? ['AI_image_generation', 'payment_workflows'] 
        : ['task_coordination'],
      
      // Communication protocols
      communicationProtocols: ['MCP'],
      authenticationStatus: 'authenticated',
      
      // Current status mapping
      status: connection.status === 'connected' ? 'online' : 'offline',
      currentWorkload: getWorkloadForConnection(connection.connectionId, liveData),
      
      // Integration status
      integrationStatus: 'integrated',
      lastHeartbeat: ensureDate(connection.lastActivity),
      
      // Performance metrics based on real usage
      successRate: calculateSuccessRate(connection.connectionId, liveData),
      averageResponseTime: 150, // TODO: Track real response times
      totalTasksCompleted: getCompletedTasksCount(connection.connectionId, liveData)
    };
  });

  // Convert live workflows to dashboard workflow instances
  const workflows: Record<string, WorkflowInstance> = {};
  
  // Active workflows
  Object.values(liveData.activeWorkflows).forEach((workflow: LiveWorkflow) => {
    workflows[workflow.workflowId] = convertWorkflowToDashboard(workflow);
  });
  
  // Add completed workflows to the mix
  liveData.completedWorkflows.slice(-10).forEach((workflow: LiveWorkflow) => {
    workflows[workflow.workflowId] = convertWorkflowToDashboard(workflow);
  });

  return {
    agents,
    workflows,
    agentConnections: [], // TODO: Add if needed
    communications: [], // TODO: Add if needed  
    integrations: [], // TODO: Add if needed
    systemMetrics: {
      totalAgents: Object.keys(agents).length,
      activeWorkflows: Object.keys(liveData.activeWorkflows).length,
      completedWorkflows: liveData.completedWorkflows.length,
      failedWorkflows: liveData.completedWorkflows.filter(w => w.status === 'failed').length,
      totalTransactionVolume: liveData.totalRevenue,
      averageWorkflowDuration: calculateAverageWorkflowDuration(liveData),
      systemUptime: Date.now() - 1700000000000, // Rough uptime
      errorRate: calculateErrorRate(liveData)
    },
    lastUpdated: liveData.lastUpdated,
    connectionStatus: liveData.systemStatus === 'operational' ? 'connected' : 'disconnected'
  };
}

// Helper functions
function getWorkloadForConnection(connectionId: string, liveData: LiveEcosystemState): number {
  const activeWorkflows = Object.values(liveData.activeWorkflows)
    .filter(w => w.connectionId === connectionId);
  return Math.min(100, activeWorkflows.length * 25); // 25% per active workflow
}

function calculateSuccessRate(connectionId: string, liveData: LiveEcosystemState): number {
  const allWorkflows = [
    ...Object.values(liveData.activeWorkflows),
    ...liveData.completedWorkflows
  ].filter(w => w.connectionId === connectionId);
  
  if (allWorkflows.length === 0) return 100;
  
  const completedSuccessfully = allWorkflows.filter(w => w.status === 'completed').length;
  return Math.round((completedSuccessfully / allWorkflows.length) * 100);
}

function getCompletedTasksCount(connectionId: string, liveData: LiveEcosystemState): number {
  return liveData.completedWorkflows.filter(w => w.connectionId === connectionId).length;
}

function convertWorkflowToDashboard(workflow: LiveWorkflow): WorkflowInstance {
  // Helper function to ensure Date objects
  const ensureDate = (dateValue: Date | string | number | unknown): Date => {
    if (dateValue instanceof Date) {
      return dateValue;
    }
    if (typeof dateValue === 'string' || typeof dateValue === 'number') {
      const parsed = new Date(dateValue);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    }
    return new Date(); // Fallback to current date
  };

  const createdAt = ensureDate(workflow.createdAt);
  const updatedAt = ensureDate(workflow.updatedAt);
  const completedAt = workflow.completedAt ? ensureDate(workflow.completedAt) : undefined;

  return {
    workflowId: workflow.workflowId,
    workflowType: 'social_media_creation', // Map to dashboard type
    
    primaryAgent: workflow.connectionId,
    participatingAgents: [workflow.connectionId],
    
    currentPhase: mapStatusToPhase(workflow.status),
    phases: mapWorkflowStepsToPhases(workflow),
    
    budgetParameters: {
      totalBudget: workflow.amountCents,
      agentFees: [{
        agentId: workflow.connectionId,
        baseRate: workflow.amountCents
      }],
      platformFee: 0,
      estimatedCosts: [{
        service: 'image_generation',
        provider: 'OpenAI_DALL_E',
        estimatedCost: workflow.amountCents,
        confidence: 95
      }],
      paymentDistribution: [{
        agentId: workflow.connectionId,
        amount: workflow.amountCents,
        paymentStatus: workflow.status === 'completed' ? 'completed' : 'pending',
        paymentMethod: 'omypayments'
      }]
    },
    
    serviceTerms: {
      deliverables: [{
        id: 'image_output',
        name: 'Generated Image',
        description: workflow.description,
        format: 'image/jpeg',
        requiredBy: new Date(createdAt.getTime() + 30 * 60 * 1000), // 30 min deadline
        status: workflow.imageUrl ? 'approved' : workflow.status === 'image_generating' ? 'in_progress' : 'pending'
      }],
      qualityStandards: [{
        metric: 'image_quality',
        threshold: 95,
        description: 'High-quality AI generated image'
      }],
      timeline: {
        startDate: createdAt,
        endDate: completedAt || new Date(createdAt.getTime() + 30 * 60 * 1000),
        milestones: [{
          id: 'payment_complete',
          name: 'Payment Confirmed',
          dueDate: new Date(createdAt.getTime() + 10 * 60 * 1000),
          status: workflow.status === 'payment_confirmed' || workflow.status === 'completed' ? 'completed' : 'pending',
          dependencies: []
        }]
      },
      revisionPolicy: {
        maxRevisions: 2,
        revisionTimeframe: 24
      }
    },
    
    verification: {
      verificationSteps: [{
        stepId: 'payment_verification',
        name: 'Payment Confirmation',
        description: 'Verify payment completion via Omypayments',
        status: workflow.status === 'payment_confirmed' || workflow.status === 'completed' ? 'completed' : 'pending',
        automatedCheck: true,
        result: workflow.status === 'payment_confirmed' || workflow.status === 'completed' ? {
          passed: true,
          score: 100
        } : undefined
      }],
      overallStatus: workflow.status === 'completed' ? 'completed' : 'in_progress',
      completedBy: workflow.status === 'completed' ? workflow.connectionId : undefined,
      completedAt: completedAt
    },
    
    progress: {
      overall: getWorkflowProgress(workflow),
      phases: [{
        phase: mapStatusToPhase(workflow.status),
        progress: getWorkflowProgress(workflow),
        blockers: workflow.status === 'failed' ? ['Payment or generation failed'] : []
      }],
      bottlenecks: [],
      estimatedTimeRemaining: workflow.status === 'completed' ? 0 : 5 * 60 * 1000 // 5 minutes
    },
    
    createdAt: createdAt,
    updatedAt: updatedAt,
    estimatedCompletion: completedAt || new Date(createdAt.getTime() + 30 * 60 * 1000)
  };
}

// Map workflow status to dashboard phase
function mapStatusToPhase(status: string): WorkflowPhase {
  const phaseMap: Record<string, string> = {
    'payment_pending': 'budget_establishment',
    'payment_confirmed': 'work_in_progress', 
    'image_generating': 'work_in_progress',
    'completed': 'workflow_completion',
    'failed': 'workflow_completion'
  };
  return (phaseMap[status] || 'request_received') as WorkflowPhase;
}

// Map workflow steps to dashboard phases
function mapWorkflowStepsToPhases(workflow: LiveWorkflow): WorkflowPhaseStatus[] {
  // Helper function to ensure Date objects for steps
  const ensureDate = (dateValue: Date | string | number | unknown): Date => {
    if (dateValue instanceof Date) {
      return dateValue;
    }
    if (typeof dateValue === 'string' || typeof dateValue === 'number') {
      const parsed = new Date(dateValue);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    }
    return new Date(); // Fallback to current date
  };

  return workflow.steps.map(step => ({
    phase: (step.stepType === 'payment_initiation' ? 'budget_establishment' :
           step.stepType === 'payment_confirmation' ? 'work_in_progress' :
           step.stepType === 'image_generation' ? 'work_in_progress' :
           'workflow_completion') as WorkflowPhase,
    status: (step.status === 'completed' ? 'completed' :
            step.status === 'failed' ? 'failed' : 
            'active') as 'completed' | 'failed' | 'pending' | 'active' | 'skipped',
    startedAt: ensureDate(step.timestamp),
    completedAt: step.status === 'completed' ? ensureDate(step.timestamp) : undefined,
    duration: 0,
    notes: `${step.stepType} ${step.status}`
  }));
}

// Calculate average workflow duration
function calculateAverageWorkflowDuration(liveData: LiveEcosystemState): number {
  // Helper function to ensure Date objects
  const ensureDate = (dateValue: Date | string | number | unknown): Date => {
    if (dateValue instanceof Date) {
      return dateValue;
    }
    if (typeof dateValue === 'string' || typeof dateValue === 'number') {
      const parsed = new Date(dateValue);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    }
    return new Date(); // Fallback to current date
  };

  const completed = liveData.completedWorkflows.filter(w => w.completedAt);
  if (completed.length === 0) return 0;
  
  const totalDuration = completed.reduce((sum, w) => {
    const completedAt = ensureDate(w.completedAt!);
    const createdAt = ensureDate(w.createdAt);
    return sum + (completedAt.getTime() - createdAt.getTime());
  }, 0);
  
  return totalDuration / completed.length;
}

// Calculate system error rate
function calculateErrorRate(liveData: LiveEcosystemState): number {
  const totalWorkflows = Object.keys(liveData.activeWorkflows).length + liveData.completedWorkflows.length;
  if (totalWorkflows === 0) return 0;
  
  const failedWorkflows = liveData.completedWorkflows.filter(w => w.status === 'failed').length;
  return Math.round((failedWorkflows / totalWorkflows) * 100);
}

// Calculate workflow progress percentage
function getWorkflowProgress(workflow: LiveWorkflow): number {
  switch (workflow.status) {
    case 'payment_pending': return 25;
    case 'payment_confirmed': return 50;
    case 'image_generating': return 75;
    case 'completed': return 100;
    case 'failed': return 0;
    default: return 0;
  }
} 