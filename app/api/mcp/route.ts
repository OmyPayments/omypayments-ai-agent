import { NextRequest } from 'next/server';
import { handler } from '../../../mcp/server';

// POST handler for MCP calls
export async function POST(request: NextRequest) {
  return handler(request);
}

// GET handler for server-sent events (SSE)
export async function GET(request: NextRequest) {
  // Basic SSE response - will need further implementation to fully support streaming
  if (request.headers.get('accept') === 'text/event-stream') {
    return new Response(
      new ReadableStream({
        start(controller) {
          // Send initial SSE setup
          controller.enqueue('event: connected\ndata: {"status":"connected"}\n\n');
          
          // Keep connection alive with empty comments
          const intervalId = setInterval(() => {
            controller.enqueue(': keepalive\n\n');
          }, 15000);
          
          // Clean up on close
          request.signal.addEventListener('abort', () => {
            clearInterval(intervalId);
            controller.close();
          });
        }
      }),
      {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        }
      }
    );
  }
  
  // Fall back to JSON error if not an SSE request
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed" },
      id: null
    }),
    { status: 405, headers: { 'Content-Type': 'application/json' } }
  );
} 