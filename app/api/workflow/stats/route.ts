import { NextResponse } from 'next/server';
import { convexWorkflowTracker } from '../../../../lib/convexClient';

export async function GET() {
  try {
    const stats = await convexWorkflowTracker.getSystemStats();
    const statusHistory = await convexWorkflowTracker.getStatusHistory();
    const ecosystemState = await convexWorkflowTracker.getEcosystemState();
    
    return NextResponse.json({
      success: true,
      data: {
        systemStats: stats,
        recentStatusChanges: statusHistory.slice(-10), // Last 10 changes
        totalStatusChanges: statusHistory.length,
        ecosystemState: {
          ...ecosystemState,
          // Convert Maps to objects for JSON serialization
          mcpConnections: ecosystemState.totalConnections || 0,
          activeWorkflows: Object.keys(ecosystemState.activeWorkflows || {}).length
        }
      }
    });
  } catch (error) {
    console.error('Error getting workflow stats:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Failed to get workflow stats'
    }, { status: 500 });
  }
} 