import { NextResponse } from 'next/server';
import { convex, convexWorkflowTracker, convexPaymentStore } from '../../../../lib/convexClient';

export async function GET() {
  const diagnostics = {
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL?.substring(0, 50) + '...',
    tests: {} as Record<string, { success: boolean; duration?: number; error?: string; details?: unknown }>
  };

  console.log('🔍 [Convex Health] Starting comprehensive health check...');

  // Test 1: Environment Variables
  console.log('🔍 [Convex Health] Testing environment variables...');
  diagnostics.tests.environmentVariables = {
    success: !!process.env.NEXT_PUBLIC_CONVEX_URL,
    details: {
      hasConvexUrl: !!process.env.NEXT_PUBLIC_CONVEX_URL,
      urlLength: process.env.NEXT_PUBLIC_CONVEX_URL?.length || 0,
      urlPrefix: process.env.NEXT_PUBLIC_CONVEX_URL?.substring(0, 30) + '...',
      nodeEnv: process.env.NODE_ENV
    }
  };

  // Test 2: Basic Convex Client Connectivity
  console.log('🔍 [Convex Health] Testing basic Convex client...');
  try {
    const startTime = Date.now();
    // Try to import and check if the API is available
    const { api } = await import('../../../../convex/_generated/api');
    const duration = Date.now() - startTime;
    
    diagnostics.tests.apiImport = {
      success: true,
      duration,
      details: {
        hasApi: !!api,
        hasPayments: !!api.payments,
        hasDashboard: !!api.dashboard,
        hasWorkflows: !!api.workflows,
        paymentMethods: api.payments ? Object.keys(api.payments) : [],
        dashboardMethods: api.dashboard ? Object.keys(api.dashboard) : [],
        workflowMethods: api.workflows ? Object.keys(api.workflows) : []
      }
    };
  } catch (error) {
    diagnostics.tests.apiImport = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      details: { stackTrace: error instanceof Error ? error.stack?.substring(0, 500) : undefined }
    };
  }

  // Test 3: System Stats Query
  console.log('🔍 [Convex Health] Testing system stats query...');
  try {
    const startTime = Date.now();
    const stats = await convexWorkflowTracker.getSystemStats();
    const duration = Date.now() - startTime;
    
    diagnostics.tests.systemStats = {
      success: true,
      duration,
      details: {
        hasStats: !!stats,
        statsKeys: stats ? Object.keys(stats) : [],
        statsType: typeof stats
      }
    };
  } catch (error) {
    diagnostics.tests.systemStats = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      details: {
        errorName: error instanceof Error ? error.name : 'Unknown',
        stackTrace: error instanceof Error ? error.stack?.substring(0, 500) : undefined
      }
    };
  }

  // Test 4: Ecosystem State Query (the failing one)
  console.log('🔍 [Convex Health] Testing ecosystem state query...');
  try {
    const startTime = Date.now();
    const ecosystemState = await convexWorkflowTracker.getEcosystemState();
    const duration = Date.now() - startTime;
    
    diagnostics.tests.ecosystemState = {
      success: true,
      duration,
      details: {
        hasData: !!ecosystemState,
        dataKeys: ecosystemState ? Object.keys(ecosystemState) : [],
                 totalConnections: (ecosystemState as Record<string, unknown>)?.totalConnections,
         totalWorkflows: (ecosystemState as Record<string, unknown>)?.totalWorkflows,
         systemStatus: (ecosystemState as Record<string, unknown>)?.systemStatus,
         hasErrorDetails: !!(ecosystemState as Record<string, unknown>)?.errorDetails
      }
    };
  } catch (error) {
    diagnostics.tests.ecosystemState = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      details: {
        errorName: error instanceof Error ? error.name : 'Unknown',
        stackTrace: error instanceof Error ? error.stack?.substring(0, 1000) : undefined,
        isServerError: error instanceof Error ? error.message.includes('Server Error') : false,
        hasRequestId: error instanceof Error ? error.message.includes('Request ID:') : false
      }
    };
  }

  // Test 5: Payment Store Functionality
  console.log('🔍 [Convex Health] Testing payment store...');
  try {
    const startTime = Date.now();
    const payments = await convexPaymentStore.getAllPayments();
    const duration = Date.now() - startTime;
    
    diagnostics.tests.paymentStore = {
      success: true,
      duration,
      details: {
        paymentCount: payments?.length || 0,
        hasPayments: Array.isArray(payments)
      }
    };
  } catch (error) {
    diagnostics.tests.paymentStore = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      details: {
        errorName: error instanceof Error ? error.name : 'Unknown'
      }
    };
  }

  // Test 6: Individual Function Calls
  console.log('🔍 [Convex Health] Testing individual Convex functions...');
  try {
    const { api } = await import('../../../../convex/_generated/api');
    
    // Test each function individually
    const functionTests = [];
    
    // Test workflows.getEcosystemState specifically (the new working function)
    try {
      const startTime = Date.now();
              const result = await convex.query(api.workflows.getEcosystemStateV2, {});
      const duration = Date.now() - startTime;
      
      functionTests.push({
        function: 'workflows.getEcosystemStateV2',
        success: true,
        duration,
        hasResult: !!result
      });
    } catch (error) {
      functionTests.push({
        function: 'workflows.getEcosystemStateV2',
        success: false,
        error: error instanceof Error ? error.message : String(error),
        errorType: error instanceof Error ? error.name : 'Unknown'
      });
    }

    // Test workflows.getSystemStats specifically
    try {
      const startTime = Date.now();
      const result = await convex.query(api.workflows.getSystemStats, {});
      const duration = Date.now() - startTime;
      
      functionTests.push({
        function: 'workflows.getSystemStats',
        success: true,
        duration,
        resultCount: result ? Object.keys(result).length : 0
      });
    } catch (error) {
      functionTests.push({
        function: 'workflows.getSystemStats',
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Test payments.getAllPayments
    try {
      const startTime = Date.now();
      const result = await convex.query(api.payments.getAllPayments, {});
      const duration = Date.now() - startTime;
      
      functionTests.push({
        function: 'payments.getAllPayments',
        success: true,
        duration,
        resultCount: result?.length || 0
      });
    } catch (error) {
      functionTests.push({
        function: 'payments.getAllPayments',
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Test NEW simple transactions function
    try {
      const startTime = Date.now();
      const result = await convex.query(api.workflows.getSimpleTransactions, {});
      const duration = Date.now() - startTime;
      
      functionTests.push({
        function: 'workflows.getSimpleTransactions',
        success: true,
        duration,
        resultCount: result?.length || 0,
        sampleData: result?.slice(0, 1) || []
      });
    } catch (error) {
      functionTests.push({
        function: 'workflows.getSimpleTransactions',
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Test NEW minimal test function
    try {
      const startTime = Date.now();
      const result = await convex.query(api.workflows.testMinimalQuery, {});
      const duration = Date.now() - startTime;
      
      functionTests.push({
        function: 'workflows.testMinimalQuery',
        success: true,
        duration,
        resultKeys: result ? Object.keys(result) : []
      });
    } catch (error) {
      functionTests.push({
        function: 'workflows.testMinimalQuery',
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    diagnostics.tests.individualFunctions = {
      success: functionTests.some(t => t.success),
      details: { tests: functionTests }
    };
  } catch (error) {
    diagnostics.tests.individualFunctions = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }

  // Overall Health Assessment
  const successfulTests = Object.values(diagnostics.tests).filter(t => t.success).length;
  const totalTests = Object.keys(diagnostics.tests).length;
  const healthScore = (successfulTests / totalTests) * 100;

  console.log(`🔍 [Convex Health] Health check complete: ${successfulTests}/${totalTests} tests passed (${healthScore.toFixed(1)}%)`);

  return NextResponse.json({
    ...diagnostics,
    summary: {
      healthScore: `${healthScore.toFixed(1)}%`,
      successfulTests,
      totalTests,
      critical: !diagnostics.tests.environmentVariables?.success || !diagnostics.tests.apiImport?.success,
      recommendations: generateRecommendations(diagnostics.tests)
    }
  });
}

function generateRecommendations(tests: Record<string, { success: boolean; error?: string }>) {
  const recommendations = [];

  if (!tests.environmentVariables?.success) {
    recommendations.push('❌ CRITICAL: NEXT_PUBLIC_CONVEX_URL environment variable is missing or invalid');
  }

  if (!tests.apiImport?.success) {
    recommendations.push('❌ CRITICAL: Convex API import failed - check if convex schema is deployed');
  }

  if (!tests.systemStats?.success) {
    recommendations.push('⚠️ WARNING: System stats query failed - check Convex deployment');
  }

  if (!tests.ecosystemState?.success) {
    const error = tests.ecosystemState?.error || '';
    if (error.includes('Server Error')) {
      recommendations.push('❌ CRITICAL: Convex server error detected - likely schema/deployment mismatch');
      recommendations.push('💡 FIX: Run `npx convex deploy` to deploy latest schema');
    }
    if (error.includes('Request ID:')) {
      recommendations.push('❌ CRITICAL: Convex internal server error - check function implementation');
    }
  }

  if (!tests.paymentStore?.success) {
    recommendations.push('⚠️ WARNING: Payment store queries failing - check payments schema');
  }

  if (recommendations.length === 0) {
    recommendations.push('✅ All systems operational');
  }

  return recommendations;
} 