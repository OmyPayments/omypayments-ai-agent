import { NextResponse } from 'next/server';
import { convexWorkflowTracker } from '../../../../lib/convexClient';

interface WorkflowTransaction {
  agentId: string;
  agentName: string;
  transactionId: string;
  jobStatus: string;
  amount: number;
  description: string;
  paymentLink: string;
  imageUrl: string;
  createdAt: number;
  updatedAt: number;
  workflowType: string;
  status: string;
  currentPhase: string;
}

export async function GET() {
  try {
    const stats = await convexWorkflowTracker.getSystemStats();
    const ecosystemState = await convexWorkflowTracker.getEcosystemState();
    const transactionRecords = await convexWorkflowTracker.getTransactionRecords();
    
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      environment: {
        nodeEnv: process.env.NODE_ENV,
        testMode: process.env.OMYPAYMENTS_TEST_MODE,
        isProduction: process.env.NODE_ENV === 'production',
      },
      systemStats: stats,
      counts: {
        totalConnections: ecosystemState.totalConnections || 0,
        activeWorkflows: Object.keys(ecosystemState.activeWorkflows || {}).length,
        completedWorkflows: ecosystemState.completedWorkflows?.length || 0,
        transactionRecords: transactionRecords.length,
      },
      recentTransactions: transactionRecords.slice(0, 5).map((t: WorkflowTransaction) => ({
        transactionId: t.transactionId,
        jobStatus: t.jobStatus,
        amount: t.amount,
        agentName: t.agentName,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        timeSinceUpdate: Date.now() - new Date(t.updatedAt).getTime()
      })),
      lastEcosystemUpdate: ecosystemState.lastUpdated,
      timeSinceLastUpdate: Date.now() - new Date(ecosystemState.lastUpdated).getTime()
    });
  } catch (error) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

export async function PUT() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

export async function DELETE() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
} 