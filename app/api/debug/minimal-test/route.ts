import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { ConvexHttpClient } from "convex/browser";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

interface TestResult {
  test: string;
  success: boolean;
  count?: number;
  sample?: unknown;
  error?: string;
  hasData?: boolean;
  keys?: string[];
}

export async function GET() {
  try {
    const tests: TestResult[] = [];

    // Test 1: System Stats (we know this works)
    try {
      const statsResult = await convex.query(api.workflows.getSystemStats, {});
      tests.push({
        test: "getSystemStats",
        success: true,
        hasData: !!statsResult,
        keys: Object.keys(statsResult || {})
      });
    } catch (error) {
      tests.push({
        test: "getSystemStats",
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Test 2: Simple Transactions (new working function)
    try {
      const transactionResult = await convex.query(api.workflows.getSimpleTransactions, {});
      tests.push({
        test: "getSimpleTransactions",
        success: true,
        count: Array.isArray(transactionResult) ? transactionResult.length : 0,
        sample: Array.isArray(transactionResult) && transactionResult.length > 0 ? transactionResult[0] : null
      });
    } catch (error) {
      tests.push({
        test: "getSimpleTransactions",
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Test 3: Test minimal query (should work)
    try {
      const minimalResult = await convex.query(api.workflows.testMinimalQuery, {});
      tests.push({
        test: "testMinimalQuery", 
        success: true,
        hasData: !!minimalResult,
        keys: Object.keys(minimalResult || {})
      });
    } catch (error) {
      tests.push({
        test: "testMinimalQuery",
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    return NextResponse.json({
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL?.replace(/([^.]+)\.convex\.cloud/, "$1.convex..."),
      tests,
      summary: {
        total: tests.length,
        successful: tests.filter(t => t.success).length,
        failed: tests.filter(t => !t.success).length
      }
    });

  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }
} 