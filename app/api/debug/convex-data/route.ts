import { NextResponse } from 'next/server';
import { convexPaymentStore, convexWorkflowTracker } from '../../../../lib/convexClient';

export async function GET() {
  try {
    console.log('🔍 [Debug] Fetching data from both payments and workflows tables...');
    
    // Get data from both tables
    const [paymentsData, workflowsData, systemStats] = await Promise.all([
      convexPaymentStore.getAllPayments(),
      convexWorkflowTracker.getTransactionRecords(),
      convexWorkflowTracker.getSystemStats()
    ]);
    
    console.log('🔍 [Debug] Data fetched:', {
      paymentsCount: paymentsData?.length || 0,
      workflowsCount: workflowsData?.length || 0,
      systemStats
    });
    
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        payments: {
          count: paymentsData?.length || 0,
          records: paymentsData || []
        },
        workflows: {
          count: workflowsData?.length || 0,
          records: workflowsData || []
        },
        systemStats: systemStats || {},
        summary: {
          totalPayments: paymentsData?.length || 0,
          totalWorkflows: workflowsData?.length || 0,
          explanation: "If payments > workflows, then payments are being created but workflows are not being created properly"
        }
      }
    });
    
  } catch (error) {
    console.error('❌ [Debug] Error fetching Convex data:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
} 