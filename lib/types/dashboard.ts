/**
 * Enhanced Fluxo-V3 Dashboard Type Definitions
 * Comprehensive state management for multi-agent ecosystem
 */

// Agent Core Types
export interface AgentProfile {
  // Core Identity
  agentId: string;
  agentName: string;
  agentType: 'primary' | 'buyer' | 'seller' | 'verification' | 'payment';
  
  // Capabilities
  services: string[];              // ['content_creation', 'image_generation', etc.]
  specializations: string[];       // ['social_media', 'marketing', etc.]
  
  // Interface Layer
  communicationProtocols: string[]; // ['MCP', 'REST', 'WebSocket']
  authenticationStatus: 'authenticated' | 'pending' | 'failed';
  
  // Current Status
  status: 'online' | 'busy' | 'offline' | 'error';
  currentWorkload: number;         // 0-100%
  
  // Integration Status
  integrationStatus: 'integrated' | 'pending' | 'demo_mode';
  lastHeartbeat: Date;
  
  // Performance Metrics
  successRate: number;             // 0-100%
  averageResponseTime: number;     // in milliseconds
  totalTasksCompleted: number;
}

export interface AgentConnection {
  connectionId: string;
  sourceAgentId: string;
  targetAgentId: string;
  connectionType: 'MCP' | 'REST' | 'WebSocket' | 'Direct';
  status: 'active' | 'inactive' | 'error';
  latency: number;                 // in milliseconds
  messageCount: number;
  lastActivity: Date;
}

// Workflow Types
export enum SocialMediaWorkflowPhase {
  REQUEST_RECEIVED = 'request_received',
  EVALUATING_REQUEST = 'evaluating_request',
  BUDGET_ESTABLISHMENT = 'budget_establishment',
  AGENT_SELECTION = 'agent_selection',
  TASK_DELEGATION = 'task_delegation',
  WORK_IN_PROGRESS = 'work_in_progress',
  WORK_VERIFICATION = 'work_verification',
  PAYMENT_DISTRIBUTION = 'payment_distribution',
  WORKFLOW_COMPLETION = 'workflow_completion'
}

export enum AgentToAgentWorkflowPhase {
  INITIAL_CONTACT = 'initial_contact',
  TERMS_NEGOTIATION = 'terms_negotiation',
  TERMS_AGREEMENT = 'terms_agreement',
  CONTRACT_CREATION = 'contract_creation',
  WORK_INITIATION = 'work_initiation',
  WORK_DELIVERY = 'work_delivery',
  DELIVERABLE_VERIFICATION = 'deliverable_verification',
  PAYMENT_PROCESSING = 'payment_processing',
  TRANSACTION_FINALIZATION = 'transaction_finalization',
  RECORD_STORAGE = 'record_storage'
}

export type WorkflowPhase = SocialMediaWorkflowPhase | AgentToAgentWorkflowPhase;

export interface WorkflowInstance {
  workflowId: string;
  workflowType: 'social_media_creation' | 'agent_to_agent_payment' | 'custom';
  
  // Workflow Participants
  primaryAgent: string;            // Agent orchestrating the workflow
  participatingAgents: string[];   // All agents involved
  
  // Workflow States
  currentPhase: WorkflowPhase;
  phases: WorkflowPhaseStatus[];
  
  // Business Logic
  budgetParameters: BudgetParameters;
  serviceTerms: ServiceTerms;
  verification: VerificationProcess;
  
  // Progress Tracking
  progress: WorkflowProgress;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  estimatedCompletion?: Date;
}

export interface WorkflowPhaseStatus {
  phase: WorkflowPhase;
  status: 'pending' | 'active' | 'completed' | 'failed' | 'skipped';
  startedAt?: Date;
  completedAt?: Date;
  duration?: number;               // in milliseconds
  notes?: string;
}

export interface BudgetParameters {
  totalBudget: number;             // in cents
  agentFees: AgentFee[];
  platformFee: number;             // in cents
  estimatedCosts: EstimatedCost[];
  paymentDistribution: PaymentDistribution[];
}

export interface AgentFee {
  agentId: string;
  baseRate: number;                // in cents
  performanceBonus?: number;       // in cents
  specialtyMultiplier?: number;    // percentage multiplier
}

export interface EstimatedCost {
  service: string;
  provider: string;
  estimatedCost: number;           // in cents
  confidence: number;              // 0-100%
}

export interface PaymentDistribution {
  agentId: string;
  amount: number;                  // in cents
  paymentStatus: 'pending' | 'processing' | 'completed' | 'failed';
  paymentMethod: string;
  transactionId?: string;
  completedAt?: Date;
}

export interface ServiceTerms {
  deliverables: Deliverable[];
  qualityStandards: QualityStandard[];
  timeline: Timeline;
  revisionPolicy: RevisionPolicy;
}

export interface Deliverable {
  id: string;
  name: string;
  description: string;
  format: string;
  requiredBy: Date;
  status: 'pending' | 'in_progress' | 'delivered' | 'approved' | 'rejected';
}

export interface QualityStandard {
  metric: string;
  threshold: number;
  description: string;
}

export interface Timeline {
  startDate: Date;
  endDate: Date;
  milestones: Milestone[];
}

export interface Milestone {
  id: string;
  name: string;
  dueDate: Date;
  status: 'pending' | 'completed' | 'overdue';
  dependencies: string[];
}

export interface RevisionPolicy {
  maxRevisions: number;
  revisionTimeframe: number;       // in hours
  revisionFee?: number;            // in cents
}

export interface VerificationProcess {
  verificationSteps: VerificationStep[];
  overallStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
  completedBy?: string;            // agentId
  completedAt?: Date;
}

export interface VerificationStep {
  stepId: string;
  name: string;
  description: string;
  status: 'pending' | 'completed' | 'failed';
  automatedCheck: boolean;
  result?: VerificationResult;
}

export interface VerificationResult {
  passed: boolean;
  score?: number;                  // 0-100%
  feedback?: string;
  evidence?: string[];             // URLs or file paths
}

export interface WorkflowProgress {
  overall: number;                 // 0-100%
  phases: PhaseProgress[];
  bottlenecks: Bottleneck[];
  estimatedTimeRemaining: number;  // in milliseconds
}

export interface PhaseProgress {
  phase: WorkflowPhase;
  progress: number;                // 0-100%
  blockers: string[];
}

export interface Bottleneck {
  agentId: string;
  issue: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  estimatedDelay: number;          // in milliseconds
}

// Communication Types
export interface AgentCommunication {
  messageId: string;
  fromAgentId: string;
  toAgentId: string;
  workflowId?: string;
  messageType: 'request' | 'response' | 'notification' | 'error';
  protocol: 'MCP' | 'REST' | 'WebSocket';
  payload: Record<string, unknown>;
  timestamp: Date;
  acknowledged: boolean;
  responseTime?: number;           // in milliseconds
}

// Integration Types
export interface AgentIntegration {
  integrationId: string;
  agentId: string;
  platform: string;               // 'OpenAI', 'Claude', 'Custom', etc.
  apiEndpoint: string;
  authMethod: 'apiKey' | 'oauth' | 'jwt' | 'custom';
  status: 'connected' | 'disconnected' | 'error' | 'configuring';
  lastSync: Date;
  capabilities: IntegrationCapability[];
}

export interface IntegrationCapability {
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  configuration: Record<string, unknown>;
}

// Main Dashboard State
export interface AgentEcosystemState {
  // Agent Network
  agents: Record<string, AgentProfile>;
  
  // Agent Relationships
  agentConnections: AgentConnection[];
  
  // Multi-Agent Workflows
  workflows: Record<string, WorkflowInstance>;
  
  // Communication Layer
  communications: AgentCommunication[];
  
  // System Integration
  integrations: AgentIntegration[];
  
  // System Metrics
  systemMetrics: SystemMetrics;
  
  // Dashboard State
  lastUpdated: Date;
  connectionStatus: 'connected' | 'disconnected' | 'partial';
}

export interface SystemMetrics {
  totalAgents: number;
  activeWorkflows: number;
  completedWorkflows: number;
  failedWorkflows: number;
  totalTransactionVolume: number;  // in cents
  averageWorkflowDuration: number; // in milliseconds
  systemUptime: number;            // in milliseconds
  errorRate: number;               // 0-100%
}

// Dashboard Panel Types
export interface DashboardPanel {
  id: string;
  name: string;
  type: 'agent-network' | 'workflow-orchestration' | 'transaction-reporting' | 'system-integration' | 'future-capabilities';
  visible: boolean;
  position: PanelPosition;
  data: Record<string, unknown>;
}

export interface PanelPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Demo Data Types
export interface DemoScenario {
  scenarioId: string;
  name: string;
  description: string;
  type: 'social_media_creation' | 'agent_to_agent_payment' | 'multi_agent_coordination';
  participants: string[];
  duration: number;                // in milliseconds
  phases: DemoPhase[];
  outcomes: DemoOutcome[];
}

export interface DemoPhase {
  phase: WorkflowPhase;
  duration: number;                // in milliseconds
  events: DemoEvent[];
  automatedProgress: boolean;
}

export interface DemoEvent {
  timestamp: number;               // relative to phase start
  type: 'agent_action' | 'communication' | 'payment' | 'verification';
  agentId?: string;
  description: string;
  data: Record<string, unknown>;
}

export interface DemoOutcome {
  metric: string;
  value: number;
  description: string;
  positive: boolean;
} 