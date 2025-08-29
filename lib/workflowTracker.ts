/**
 * Workflow Tracker for Real-time Dashboard Data
 * Tracks actual MCP connections, payment flows, and image generation workflows
 */

import { JobStatus, TransactionRecord } from '../components/dashboard/TransactionStatusTable';
import fs from 'fs';
import path from 'path';

// Enhanced persistence interfaces
export interface StatusHistoryEntry {
  workflowId: string;
  from: JobStatus | null;
  to: JobStatus;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface PersistentWorkflowState {
  connections: Record<string, MCPConnection>;
  activeWorkflows: Record<string, LiveWorkflow>;
  completedWorkflows: LiveWorkflow[];
  statusHistory: StatusHistoryEntry[];
  systemMetrics: {
    totalConnections: number;
    totalWorkflows: number;
    totalRevenue: number;
    lastUpdated: Date;
    serverStartTime: Date;
  };
}

export interface MCPConnection {
  connectionId: string;
  hostName: string; // e.g., "Claude AI Desktop"
  connectedAt: Date;
  lastActivity: Date;
  status: 'connected' | 'disconnected';
  toolsUsed: string[];
  totalRequests: number;
  userAgent?: string;
  agentType?: string; // e.g., "fluxo-image"
  capabilities?: string[]; // e.g., ["image_generation", "payment_processing"]
}

export interface WorkflowStep {
  stepId: string;
  stepType: 'payment_initiation' | 'payment_confirmation' | 'image_generation' | 'workflow_complete';
  timestamp: Date;
  details: Record<string, unknown>;
  status: 'pending' | 'completed' | 'failed';
}

export interface LiveWorkflow {
  workflowId: string; // serviceReferenceId from the functional spec
  connectionId: string; // which MCP connection initiated this
  workflowType: 'image_generation_with_payment';
  status: 'payment_pending' | 'payment_confirmed' | 'image_generating' | 'completed' | 'failed';
  currentPhase: string;
  
  // NEW: Complete Job Status Lifecycle
  jobStatus: JobStatus;
  
  // Payment details
  amountCents: number;
  description: string;
  omypaymentsInvoiceId?: string;
  paymentLink?: string;
  
  // Image details
  imagePrompt?: string;
  imageUrl?: string;
  
  // Workflow steps timeline
  steps: WorkflowStep[];
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface LiveEcosystemState {
  // Real MCP connections
  mcpConnections: Record<string, MCPConnection>;
  
  // Active workflows
  activeWorkflows: Record<string, LiveWorkflow>;
  
  // Historical data
  completedWorkflows: LiveWorkflow[];
  
  // System stats
  totalConnections: number;
  totalWorkflows: number;
  totalRevenue: number;
  
  // Real-time status
  lastUpdated: Date;
  systemStatus: 'operational' | 'degraded' | 'maintenance';
}

class WorkflowTracker {
  private connections: Map<string, MCPConnection> = new Map();
  private workflows: Map<string, LiveWorkflow> = new Map();
  private completedWorkflows: LiveWorkflow[] = [];
  private listeners: ((state: LiveEcosystemState) => void)[] = [];
  private statusHistory: StatusHistoryEntry[] = [];
  private serverStartTime: Date = new Date();
  
  // Track the last time data actually changed to prevent unnecessary re-renders
  private lastDataChange: Date = new Date();
  
  // Persistence configuration
  private readonly WORKFLOW_STORE_PATH: string;
  private isTestMode: boolean;
  
  // Timing configuration for different environments
  private readonly USE_PRODUCTION_TIMING: boolean;

  constructor() {
    // Set up file path - exclude from git via .gitignore
    this.WORKFLOW_STORE_PATH = path.join(process.cwd(), 'workflow-store.json');
    this.isTestMode = process.env.NODE_ENV === 'test';
    this.USE_PRODUCTION_TIMING = process.env.NODE_ENV === 'production';
    
    // Load existing state on startup (only in production)
    if (!this.isTestMode) {
      this.loadState();
      console.log('🔄 WorkflowTracker: Persistent state loaded');
    }
  }

  // Save current state to JSON file
  private saveState(): void {
    if (this.isTestMode) return; // Don't save during tests

    try {
      const state: PersistentWorkflowState = {
        connections: Object.fromEntries(this.connections),
        activeWorkflows: Object.fromEntries(this.workflows),
        completedWorkflows: this.completedWorkflows,
        statusHistory: this.statusHistory.slice(-1000), // Keep last 1000 status changes
        systemMetrics: {
          totalConnections: this.connections.size,
          totalWorkflows: this.workflows.size + this.completedWorkflows.length,
          totalRevenue: [...this.workflows.values(), ...this.completedWorkflows]
            .filter(w => w.status === 'completed' || w.status === 'payment_confirmed' || w.status === 'image_generating')
            .reduce((sum, w) => sum + w.amountCents, 0),
          lastUpdated: new Date(),
          serverStartTime: this.serverStartTime
        }
      };

      fs.writeFileSync(this.WORKFLOW_STORE_PATH, JSON.stringify(state, null, 2));
      console.log('💾 Workflow state saved to disk');
    } catch (error) {
      console.error('❌ Error saving workflow state:', error);
    }
  }

  // Load state from JSON file
  private loadState(): void {
    try {
      if (!fs.existsSync(this.WORKFLOW_STORE_PATH)) {
        console.log('📂 No existing workflow store found, starting fresh');
        return;
      }

      const data = fs.readFileSync(this.WORKFLOW_STORE_PATH, 'utf-8');
      const state: PersistentWorkflowState = JSON.parse(data);

      // Restore connections
      this.connections = new Map(Object.entries(state.connections).map(([id, conn]) => [
        id,
        {
          ...conn,
          connectedAt: new Date(conn.connectedAt),
          lastActivity: new Date(conn.lastActivity),
          status: 'connected' as const // Assume all connections are active on restart
        }
      ]));

      // Restore workflows with date parsing
      this.workflows = new Map(Object.entries(state.activeWorkflows).map(([id, workflow]) => [
        id,
        {
          ...workflow,
          createdAt: new Date(workflow.createdAt),
          updatedAt: new Date(workflow.updatedAt),
          completedAt: workflow.completedAt ? new Date(workflow.completedAt) : undefined,
          steps: workflow.steps.map(step => ({
            ...step,
            timestamp: new Date(step.timestamp)
          }))
        }
      ]));

      // Restore completed workflows
      this.completedWorkflows = state.completedWorkflows.map(workflow => ({
        ...workflow,
        createdAt: new Date(workflow.createdAt),
        updatedAt: new Date(workflow.updatedAt),
        completedAt: workflow.completedAt ? new Date(workflow.completedAt) : undefined,
        steps: workflow.steps.map(step => ({
          ...step,
          timestamp: new Date(step.timestamp)
        }))
      }));

      // Restore status history
      this.statusHistory = state.statusHistory.map(entry => ({
        ...entry,
        timestamp: new Date(entry.timestamp)
      }));

      console.log(`📊 Restored state: ${this.connections.size} connections, ${this.workflows.size} active workflows, ${this.completedWorkflows.length} completed`);
    } catch (error) {
      console.error('❌ Error loading workflow state:', error);
      console.log('🔄 Starting with fresh state');
    }
  }

  // Track status changes for audit trail
  private trackStatusChange(workflowId: string, from: JobStatus | null, to: JobStatus, metadata?: Record<string, unknown>): void {
    const entry: StatusHistoryEntry = {
      workflowId,
      from,
      to,
      timestamp: new Date(),
      metadata
    };
    
    this.statusHistory.push(entry);
    console.log(`📈 Status change tracked: ${workflowId} ${from || 'NEW'} → ${to}`);
  }

  // Mark data as changed - call this whenever actual data changes
  private markDataChanged(): void {
    this.lastDataChange = new Date();
  }

  // Auto-save wrapper for all mutation methods
  private autoSave(): void {
    this.saveState();
  }

  // Clear all data (only when explicitly requested)
  clearAllData(): void {
    this.connections.clear();
    this.workflows.clear();
    this.completedWorkflows = [];
    this.statusHistory = [];
    this.serverStartTime = new Date();
    
    if (!this.isTestMode && fs.existsSync(this.WORKFLOW_STORE_PATH)) {
      fs.unlinkSync(this.WORKFLOW_STORE_PATH);
      console.log('🗑️  Workflow store cleared');
    }
    
    this.notifyListeners();
    console.log('✨ All workflow data cleared');
  }

  // Track new MCP connection - enhanced for agent tracking
  registerConnection(connectionInfo: Partial<MCPConnection> & { hostName: string }): string {
    const connectionId = connectionInfo.connectionId || `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const connection: MCPConnection = {
      connectionId,
      hostName: connectionInfo.hostName,
      connectedAt: connectionInfo.connectedAt || new Date(),
      lastActivity: connectionInfo.lastActivity || new Date(),
      status: connectionInfo.status || 'connected',
      toolsUsed: connectionInfo.toolsUsed || [],
      totalRequests: connectionInfo.totalRequests || 0,
      userAgent: connectionInfo.userAgent,
      agentType: connectionInfo.agentType, // This will be "fluxo-image" for image agents
      capabilities: connectionInfo.capabilities
    };
    
    this.connections.set(connectionId, connection);
    console.log(`📡 New MCP connection registered: ${connectionId} (${connection.hostName})`);
    if (connection.agentType) {
      console.log(`🤖 Agent type: ${connection.agentType}`);
    }
    
    this.autoSave(); // 💾 Save state after connection registration
    this.markDataChanged(); // 🔄 Mark data as changed
    this.notifyListeners();
    return connectionId;
  }

  // Backward compatibility - simple string registration
  registerSimpleConnection(hostName: string): string {
    return this.registerConnection({ hostName });
  }

  // Track MCP tool usage
  recordToolUsage(connectionId: string, toolName: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      connection.lastActivity = new Date();
      connection.totalRequests++;
      
      if (!connection.toolsUsed.includes(toolName)) {
        connection.toolsUsed.push(toolName);
      }
      
      console.log(`🔧 Tool used: ${toolName} by ${connectionId}`);
      this.autoSave(); // 💾 Save state after tool usage
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Start tracking a new workflow
  startWorkflow(
    serviceReferenceId: string, 
    connectionId: string, 
    amountCents: number, 
    description: string
  ): void {
    const workflow: LiveWorkflow = {
      workflowId: serviceReferenceId,
      connectionId,
      workflowType: 'image_generation_with_payment',
      status: 'payment_pending',
      currentPhase: 'Payment Initiation',
      jobStatus: 'TASK_REQUESTED', // Start with task requested
      amountCents,
      description,
      steps: [{
        stepId: `step_${Date.now()}`,
        stepType: 'payment_initiation',
        timestamp: new Date(),
        details: { amountCents, description },
        status: 'completed'
      }],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    this.workflows.set(serviceReferenceId, workflow);
    console.log(`🚀 New workflow started: ${serviceReferenceId}`);
    
    // Track initial status
    this.trackStatusChange(serviceReferenceId, null, 'TASK_REQUESTED', { 
      connectionId, 
      amountCents, 
      description 
    });
    
    // Progress through initial states
    setTimeout(() => this.updateJobStatus(serviceReferenceId, 'PLANNING_IN_PROGRESS'), 100);
    setTimeout(() => this.updateJobStatus(serviceReferenceId, 'QUOTE_GENERATED'), 200);
    setTimeout(() => this.updateJobStatus(serviceReferenceId, 'SERVICE_REFERENCE_CREATED'), 300);
    
    this.autoSave(); // 💾 Save state after workflow creation
    this.markDataChanged(); // 🔄 Mark data as changed
    this.notifyListeners();
  }

  // Update job status
  updateJobStatus(serviceReferenceId: string, newStatus: JobStatus): void {
    const workflow = this.workflows.get(serviceReferenceId);
    if (workflow) {
      const oldStatus = workflow.jobStatus;
      workflow.jobStatus = newStatus;
      workflow.updatedAt = new Date();
      
      // Track status change
      this.trackStatusChange(serviceReferenceId, oldStatus, newStatus);
      
      console.log(`📊 Job status updated: ${serviceReferenceId} → ${newStatus}`);
      this.autoSave(); // 💾 Save state after status change
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Update workflow with payment link
  updateWorkflowPaymentLink(serviceReferenceId: string, paymentLink: string, omypaymentsInvoiceId: string): void {
    const workflow = this.workflows.get(serviceReferenceId);
    if (workflow) {
      workflow.paymentLink = paymentLink;
      workflow.omypaymentsInvoiceId = omypaymentsInvoiceId;
      workflow.currentPhase = 'Awaiting Payment';
      workflow.jobStatus = 'PAYMENT_PENDING_USER_ACTION';
      workflow.updatedAt = new Date();
      
      workflow.steps.push({
        stepId: `step_${Date.now()}`,
        stepType: 'payment_initiation',
        timestamp: new Date(),
        details: { paymentLink, omypaymentsInvoiceId },
        status: 'completed'
      });
      
      // Progress to pending user payment
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'PENDING_USER_PAYMENT'), 500);
      
      console.log(`💳 Payment link generated for workflow: ${serviceReferenceId}`);
      this.autoSave(); // 💾 Save state after payment link update
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Update workflow when payment is confirmed
  confirmPayment(serviceReferenceId: string): void {
    const workflow = this.workflows.get(serviceReferenceId);
    if (workflow) {
      workflow.status = 'payment_confirmed';
      workflow.currentPhase = 'Payment Confirmed';
      workflow.jobStatus = 'PAID';
      workflow.updatedAt = new Date();
      
      workflow.steps.push({
        stepId: `step_${Date.now()}`,
        stepType: 'payment_confirmation',
        timestamp: new Date(),
        details: { confirmed: true },
        status: 'completed'
      });
      
      // Progress through payment confirmation states
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'PAYMENT_CONFIRMED'), 500);
      
      console.log(`✅ Payment confirmed for workflow: ${serviceReferenceId}`);
      this.autoSave(); // 💾 Save state after payment confirmation
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Update workflow when image generation starts
  startImageGeneration(serviceReferenceId: string, imagePrompt: string): void {
    const workflow = this.workflows.get(serviceReferenceId);
    if (workflow) {
      workflow.status = 'image_generating';
      workflow.currentPhase = 'Generating Image';
      workflow.imagePrompt = imagePrompt;
      workflow.jobStatus = 'SERVICE_IN_PROGRESS';
      workflow.updatedAt = new Date();
      
      workflow.steps.push({
        stepId: `step_${Date.now()}`,
        stepType: 'image_generation',
        timestamp: new Date(),
        details: { prompt: imagePrompt, status: 'started' },
        status: 'pending'
      });
      
      // Progress through image generation states
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'IMAGE_GENERATING'), 500);
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'IMAGE_UPLOADING'), 2000);
      
      console.log(`🎨 Image generation started for workflow: ${serviceReferenceId}`);
      this.autoSave(); // 💾 Save state after image generation start
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Complete workflow with generated image
  completeWorkflow(serviceReferenceId: string, imageUrl: string): void {
    const workflow = this.workflows.get(serviceReferenceId);
    if (workflow) {
      workflow.status = 'completed';
      workflow.currentPhase = 'Completed';
      workflow.imageUrl = imageUrl;
      workflow.jobStatus = 'IMAGE_GENERATED_SUCCESSFULLY';
      workflow.completedAt = new Date();
      workflow.updatedAt = new Date();
      
      // Update the last step
      const lastStep = workflow.steps[workflow.steps.length - 1];
      if (lastStep && lastStep.stepType === 'image_generation') {
        lastStep.status = 'completed';
        lastStep.details.imageUrl = imageUrl;
      }
      
      workflow.steps.push({
        stepId: `step_${Date.now()}`,
        stepType: 'workflow_complete',
        timestamp: new Date(),
        details: { imageUrl },
        status: 'completed'
      });
      
      // Progress through final states with environment-specific timing
      const timingMultiplier = this.USE_PRODUCTION_TIMING ? 1 : 0.1; // Fast timing for tests
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'ASSEMBLING_CONTENT'), 1000 * timingMultiplier);
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'CONTENT_READY'), 3000 * timingMultiplier);
      setTimeout(() => this.updateJobStatus(serviceReferenceId, 'TASK_COMPLETED'), 5000 * timingMultiplier);
      
      // Move to completed workflows after final state
      setTimeout(() => {
        this.completedWorkflows.unshift(workflow);
        this.workflows.delete(serviceReferenceId);
        this.autoSave(); // 💾 Save state after workflow completion
        this.markDataChanged(); // 🔄 Mark data as changed
        this.notifyListeners();
      }, 8000 * timingMultiplier);
      
      console.log(`🎉 Workflow completed: ${serviceReferenceId}`);
      this.autoSave(); // 💾 Save state after workflow completion update
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Fail workflow
  failWorkflow(serviceReferenceId: string, reason: string): void {
    const workflow = this.workflows.get(serviceReferenceId);
    if (workflow) {
      workflow.status = 'failed';
      workflow.currentPhase = `Failed: ${reason}`;
      workflow.updatedAt = new Date();
      
      workflow.steps.push({
        stepId: `step_${Date.now()}`,
        stepType: 'workflow_complete',
        timestamp: new Date(),
        details: { failed: true, reason },
        status: 'failed'
      });
      
      console.log(`❌ Workflow failed: ${serviceReferenceId} - ${reason}`);
      this.autoSave(); // 💾 Save state after workflow failure
      this.markDataChanged(); // 🔄 Mark data as changed
      this.notifyListeners();
    }
  }

  // Get current ecosystem state
  getEcosystemState(): LiveEcosystemState {
    const totalRevenue = [...this.workflows.values(), ...this.completedWorkflows]
      .filter(w => w.status === 'completed' || w.status === 'payment_confirmed' || w.status === 'image_generating')
      .reduce((sum, w) => sum + w.amountCents, 0);

    return {
      mcpConnections: Object.fromEntries(this.connections),
      activeWorkflows: Object.fromEntries(this.workflows),
      completedWorkflows: this.completedWorkflows.slice(0, 10), // Last 10 completed
      totalConnections: this.connections.size,
      totalWorkflows: this.workflows.size + this.completedWorkflows.length,
      totalRevenue,
      lastUpdated: this.lastDataChange, // Use actual last change time, not current time
      systemStatus: 'operational'
    };
  }

  // Subscribe to state changes
  subscribe(listener: (state: LiveEcosystemState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  private notifyListeners(): void {
    const state = this.getEcosystemState();
    this.listeners.forEach(listener => listener(state));
  }

  // Disconnect a connection
  disconnectConnection(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      connection.status = 'disconnected';
      console.log(`📡 Connection disconnected: ${connectionId}`);
      this.notifyListeners();
    }
  }

  // Clean up old data
  cleanup(maxAge: number = 24 * 60 * 60 * 1000): void {
    const cutoff = new Date(Date.now() - maxAge);
    
    // Remove old completed workflows
    this.completedWorkflows = this.completedWorkflows.filter(w => 
      w.completedAt && w.completedAt > cutoff
    );
    
    // Remove old disconnected connections
    for (const [id, connection] of this.connections.entries()) {
      if (connection.status === 'disconnected' && connection.lastActivity < cutoff) {
        this.connections.delete(id);
      }
    }
    
    this.notifyListeners();
  }

  // Create demo data for testing (for development only)
  createDemoWorkflow(): void {
    const demoConnectionId = 'demo_claude_connection_001';
    
    // 1. Register a demo fluxo-image agent
    this.registerConnection({
      connectionId: demoConnectionId,
      hostName: 'Claude AI Desktop',
      userAgent: 'Claude AI Desktop MCP Client',
      agentType: 'fluxo-image',
      capabilities: ['image_generation', 'payment_processing', 'workflow_tracking'],
      connectedAt: new Date(Date.now() - 2 * 60 * 1000), // 2 minutes ago
      lastActivity: new Date()
    });

    // 2. Start a demo workflow  
    const serviceReferenceId = 'fluxo-image-demo-workflow-001';
    this.startWorkflow(
      serviceReferenceId,
      demoConnectionId,
      500, // $5.00
      'AI Image Generation Demo - Beautiful landscape painting'
    );

    // 3. Update with payment link after job status progression
    setTimeout(() => {
      this.updateWorkflowPaymentLink(
        serviceReferenceId,
        'https://checkout.omypayments.com/demo-payment-link',
        'omy_invoice_demo_001'
      );
    }, 1000); // Wait for initial job status progression

    console.log('🎯 Demo fluxo-image workflow created successfully!');
    console.log(`📊 Agent ID: ${demoConnectionId}`);
    console.log(`🔄 Workflow ID: ${serviceReferenceId}`);
  }

  // Create multiple demo workflows at different stages for better UX testing
  createMultipleDemoWorkflows(): void {
    const demoConnectionId = 'demo_claude_connection_multi';
    
    // Register connection for multiple demos
    this.registerConnection({
      connectionId: demoConnectionId,
      hostName: 'Claude AI Desktop (Multi-Demo)',
      userAgent: 'Claude AI Desktop MCP Client',
      agentType: 'fluxo-image',
      capabilities: ['image_generation', 'payment_processing', 'workflow_tracking'],
      connectedAt: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
      lastActivity: new Date()
    });

    // Demo 1: Workflow waiting for payment (stable - won't auto-complete)
    const stableWorkflowId = 'stable-demo-workflow-001';
    this.startWorkflow(
      stableWorkflowId,
      demoConnectionId,
      750, // $7.50
      'Stable Demo - Fantasy castle illustration (awaiting payment)'
    );
    setTimeout(() => {
      this.updateWorkflowPaymentLink(
        stableWorkflowId,
        'https://checkout.omypayments.com/stable-demo-payment',
        'omy_invoice_stable_001'
      );
    }, 500);

    // Demo 2: Workflow in image generation phase (also stable)
    const imagingWorkflowId = 'imaging-demo-workflow-002';
    this.startWorkflow(
      imagingWorkflowId,
      demoConnectionId,
      1000, // $10.00
      'Stable Demo - Abstract art piece (generating image)'
    );
    setTimeout(() => {
      this.updateWorkflowPaymentLink(
        imagingWorkflowId,
        'https://checkout.omypayments.com/imaging-demo-payment',
        'omy_invoice_imaging_001'
      );
      this.confirmPayment(imagingWorkflowId);
      this.startImageGeneration(imagingWorkflowId, 'Abstract colorful digital art with flowing patterns');
    }, 1000);

    console.log('🎯 Multiple stable demo workflows created for better UX testing!');
  }

  // Simulate payment confirmation for demo
  confirmDemoPayment(): void {
    const serviceReferenceId = 'fluxo-image-demo-workflow-001';
    this.confirmPayment(serviceReferenceId);
    
    // Use environment-specific timing for demo
    const timingMultiplier = this.USE_PRODUCTION_TIMING ? 1 : 0.1; // Fast timing for tests
    
    // Simulate image generation start - increased delay for better UX
    setTimeout(() => {
      this.startImageGeneration(serviceReferenceId, 'A beautiful mountain landscape at sunset with vibrant colors');
      
      // Simulate completion after longer delay - give users time to explore the tracker
      setTimeout(() => {
        this.completeWorkflow(serviceReferenceId, 'https://ik.imagekit.io/demo/mountain-landscape.jpg');
      }, 15000 * timingMultiplier); // 15 seconds in production, 1.5 seconds in tests
    }, 2000 * timingMultiplier); // 2 seconds in production, 0.2 seconds in tests
    
    console.log('💳 Demo payment confirmed and image generation started!');
  }

  // Get status history for audit trail
  getStatusHistory(workflowId?: string): StatusHistoryEntry[] {
    if (workflowId) {
      return this.statusHistory.filter(entry => entry.workflowId === workflowId);
    }
    return this.statusHistory.slice(-100); // Last 100 status changes
  }

  // Get system stats  
  getSystemStats() {
    return {
      totalConnections: this.connections.size,
      totalActiveWorkflows: this.workflows.size,
      totalCompletedWorkflows: this.completedWorkflows.length,
      totalStatusChanges: this.statusHistory.length,
      totalRevenue: [...this.workflows.values(), ...this.completedWorkflows]
        .filter(w => w.status === 'completed' || w.status === 'payment_confirmed' || w.status === 'image_generating')
        .reduce((sum, w) => sum + w.amountCents, 0),
      uptime: Date.now() - this.serverStartTime.getTime(),
      storageFilePath: this.WORKFLOW_STORE_PATH,
      isTestMode: this.isTestMode
    };
  }

  // Get transaction records for the table
  getTransactionRecords(): TransactionRecord[] {
    const allWorkflows = [
      ...Array.from(this.workflows.values()),
      ...this.completedWorkflows
    ];
    
    return allWorkflows.map(workflow => {
      const connection = this.connections.get(workflow.connectionId);
      
      return {
        agentId: workflow.connectionId,
        agentName: connection?.agentType === 'fluxo-image' ? 'Fluxo Image Agent' : (connection?.hostName || 'Unknown Agent'),
        transactionId: workflow.workflowId,
        jobStatus: workflow.jobStatus,
        amount: workflow.amountCents,
        description: workflow.description,
        createdAt: workflow.createdAt,
        updatedAt: workflow.updatedAt,
        lastStatusChange: workflow.updatedAt,
        paymentLink: workflow.paymentLink,
        imageUrl: workflow.imageUrl,
        processingTime: workflow.completedAt ? 
          workflow.completedAt.getTime() - workflow.createdAt.getTime() : undefined
      };
    }).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()); // Most recent first
  }
}

// Singleton instance
export const workflowTracker = new WorkflowTracker();

// Auto-cleanup every hour and handle graceful shutdown
if (typeof window === 'undefined') { // Server-side only
  setInterval(() => {
    workflowTracker.cleanup();
  }, 60 * 60 * 1000);

  // Handle graceful shutdown - save state before exit
  const gracefulShutdown = () => {
    console.log('🔄 Graceful shutdown initiated - saving workflow state...');
    workflowTracker['saveState'](); // Access private method for shutdown
    console.log('✅ Workflow state saved on shutdown');
    process.exit(0);
  };

  process.on('SIGINT', gracefulShutdown);  // Ctrl+C
  process.on('SIGTERM', gracefulShutdown); // Termination signal
  process.on('SIGUSR2', gracefulShutdown); // Nodemon restart
} 