import { NextResponse } from 'next/server';

export async function GET() {
  const diagnostics = {
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    tests: {} as Record<string, { success: boolean; error?: string; details?: unknown }>
  };

  console.log('🔍 [Schema Check] Starting schema verification...');

  // Test 1: Check if we can import the generated API
  try {
    console.log('🔍 [Schema Check] Testing API import...');
    const { api } = await import('../../../../convex/_generated/api');
    
    diagnostics.tests.apiImport = {
      success: true,
      details: {
        hasApi: !!api,
        topLevelKeys: Object.keys(api),
        paymentsFunctions: api.payments ? Object.keys(api.payments) : [],
        dashboardFunctions: api.dashboard ? Object.keys(api.dashboard) : [],
        workflowsFunctions: api.workflows ? Object.keys(api.workflows) : []
      }
    };
    
    console.log('✅ [Schema Check] API import successful');
    console.log('📋 [Schema Check] Available functions:', Object.keys(api));
  } catch (error) {
    console.error('❌ [Schema Check] API import failed:', error);
    diagnostics.tests.apiImport = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
      details: {
        errorType: error instanceof Error ? error.name : 'Unknown',
        stackTrace: error instanceof Error ? error.stack?.substring(0, 500) : undefined
      }
    };
  }

  // Test 2: Check individual function signatures
  try {
    console.log('🔍 [Schema Check] Checking function signatures...');
    const { api } = await import('../../../../convex/_generated/api');
    
    const functionChecks = {
      'dashboard.getLiveData': {
        exists: !!(api.dashboard?.getLiveData),
        type: typeof api.dashboard?.getLiveData
      },
      'payments.getAllPayments': {
        exists: !!(api.payments?.getAllPayments),
        type: typeof api.payments?.getAllPayments
      },
      'workflows.registerConnection': {
        exists: !!(api.workflows?.registerConnection),
        type: typeof api.workflows?.registerConnection
      }
    };
    
    diagnostics.tests.functionSignatures = {
      success: Object.values(functionChecks).every(check => check.exists),
      details: functionChecks
    };
    
    console.log('✅ [Schema Check] Function signatures checked');
  } catch (error) {
    console.error('❌ [Schema Check] Function signature check failed:', error);
    diagnostics.tests.functionSignatures = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }

  // Test 3: Environment and file system checks
  try {
    console.log('🔍 [Schema Check] Checking environment...');
    
    diagnostics.tests.environment = {
      success: true,
      details: {
        nodeEnv: process.env.NODE_ENV,
        hasConvexUrl: !!process.env.NEXT_PUBLIC_CONVEX_URL,
        convexUrlValid: !!(process.env.NEXT_PUBLIC_CONVEX_URL?.startsWith('https://')),
        platform: process.platform,
        nodeVersion: process.version
      }
    };
    
    console.log('✅ [Schema Check] Environment checked');
  } catch (error) {
    console.error('❌ [Schema Check] Environment check failed:', error);
    diagnostics.tests.environment = {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }

  // Summary
  const successfulTests = Object.values(diagnostics.tests).filter(t => t.success).length;
  const totalTests = Object.keys(diagnostics.tests).length;
  const healthScore = (successfulTests / totalTests) * 100;

  console.log(`🔍 [Schema Check] Schema verification complete: ${successfulTests}/${totalTests} tests passed`);

  // Generate specific recommendations
  const recommendations = [];
  
  if (!diagnostics.tests.apiImport?.success) {
    recommendations.push('❌ CRITICAL: Cannot import Convex API - run `npx convex deploy`');
    recommendations.push('💡 TIP: Make sure you have a valid convex/ directory with schema files');
  }
  
  if (!diagnostics.tests.functionSignatures?.success) {
    recommendations.push('⚠️ WARNING: Some expected functions are missing from the schema');
    recommendations.push('💡 TIP: Check if your Convex functions match the expected names');
  }
  
  if (!diagnostics.tests.environment?.success) {
    recommendations.push('⚠️ WARNING: Environment configuration issues detected');
  }
  
  const environmentDetails = diagnostics.tests.environment?.details as Record<string, unknown>;
  if (!environmentDetails?.hasConvexUrl) {
    recommendations.push('❌ CRITICAL: NEXT_PUBLIC_CONVEX_URL is not set');
  } else if (!environmentDetails?.convexUrlValid) {
    recommendations.push('⚠️ WARNING: NEXT_PUBLIC_CONVEX_URL may not be valid (should start with https://)');
  }
  
  if (recommendations.length === 0) {
    recommendations.push('✅ Schema appears to be properly configured');
  }

  return NextResponse.json({
    ...diagnostics,
    summary: {
      healthScore: `${healthScore.toFixed(1)}%`,
      successfulTests,
      totalTests,
      allPassed: successfulTests === totalTests,
      recommendations
    }
  });
} 