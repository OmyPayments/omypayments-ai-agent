import { NextResponse } from 'next/server';
import { convexWorkflowTracker } from '../../../../lib/convexClient';

export async function POST() {
  try {
    await convexWorkflowTracker.clearAllData();
    
    return NextResponse.json({
      success: true,
      message: 'All workflow data cleared successfully'
    });
  } catch (error) {
    console.error('Error clearing workflow data:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Failed to clear workflow data'
    }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Use POST to clear all workflow data',
    endpoint: '/api/workflow/clear'
  });
} 