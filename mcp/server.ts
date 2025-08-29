import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { generateImageAfterPayment } from './tools/generateImage';
import { 
  handleInitiatePayment, 
  InitiatePaymentInputSchema 
} from './tools/initiatePayment';
import { 
  handleGetPaymentStatus, 
  GetPaymentStatusInputSchema 
} from './tools/getPaymentStatus';
import { 
  getImageGenerationStatus,
  getImageGenerationStatusInputSchema 
} from './tools/getImageGenerationStatus';
import { 
  manualProcessJobs,
  manualProcessJobsInputSchema 
} from './tools/manualProcessJobs';
import { convexWorkflowTracker } from '../lib/convexClient';
import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';

/**
 * All protocol versions this server understands.
 * Keep the latest at the end of the array.
 */
const SUPPORTED_PROTOCOL_VERSIONS = ['2024-11-05', '2025-03-26'];

/** Minimal shape for incoming JSON-RPC requests */
interface JSONRPCRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

/* -------------------------------------------------------------------------- */
/*  MCP server setup                                                          */
/* -------------------------------------------------------------------------- */

export const mcpServer = new McpServer({
  name: 'fluxo-v3',
  version: '0.1.0',
});

// Register image generation tool
mcpServer.tool(
  'generate_image_after_payment',
  'Generate an image after payment verification and host it on ImageKit',
  generateImageAfterPayment.parameters.shape,
  async (params: z.infer<typeof generateImageAfterPayment.parameters>) => {
    const result = await generateImageAfterPayment.execute(params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
);

// Register payment initiation tool
mcpServer.tool(
  'initiate_payment_for_service',
  'Creates a payment invoice via Omypayments for a given service',
  InitiatePaymentInputSchema.shape,
  async (params: z.infer<typeof InitiatePaymentInputSchema>) => {
    const result = await handleInitiatePayment(params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
);

// Register payment status tool
mcpServer.tool(
  'get_payment_status',
  'Checks the payment status for a given service reference ID',
  GetPaymentStatusInputSchema.shape,
  async (params: z.infer<typeof GetPaymentStatusInputSchema>) => {
    const result = await handleGetPaymentStatus(params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
);

// Register image generation status tool (for async polling)
mcpServer.tool(
  'get_image_generation_status',
  'Check the status of an async image generation job',
  getImageGenerationStatusInputSchema._def.schema.shape,
  async (params: z.infer<typeof getImageGenerationStatusInputSchema>) => {
    const result = await getImageGenerationStatus.execute(params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
);

// Register manual job processing tool (fallback when auto-trigger fails)
mcpServer.tool(
  'manual_process_jobs',
  'Manually trigger processing of pending image generation jobs',
  manualProcessJobsInputSchema.shape,
  async (params: z.infer<typeof manualProcessJobsInputSchema>) => {
    const result = await manualProcessJobs.execute(params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
);

/* -------------------------------------------------------------------------- */
/*  Connection tracking for MCP clients                                       */
/* -------------------------------------------------------------------------- */

// Store connection mappings by user agent to persist across requests
const connectionMap = new Map<string, string>();

function getOrCreateConnectionId(userAgent: string): string {
  // Create a stable key from user agent (remove version numbers for consistency)
  const stableKey = userAgent.replace(/\d+\.\d+\.\d+/g, 'x.x.x');
  
  if (connectionMap.has(stableKey)) {
    return connectionMap.get(stableKey)!;
  }
  
  const newConnectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  connectionMap.set(stableKey, newConnectionId);
  return newConnectionId;
}

/* -------------------------------------------------------------------------- */
/*  Next.js route handler                                                     */
/* -------------------------------------------------------------------------- */

export async function handler(req: NextRequest) {
  try {
    if (req.method !== 'POST') {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Method not allowed' },
          id: null,
        },
        { status: 405 }
      );
    }

    const rpcMessage: JSONRPCRequest = await req.json();
    console.log('Received MCP request:', JSON.stringify(rpcMessage, null, 2));

    // Extract connection info from headers and get/create persistent connection ID
    const userAgent = req.headers.get('user-agent') || 'Unknown MCP Client';
    const connectionId = getOrCreateConnectionId(userAgent);
    
    console.log(`🔍 MCP Request Debug:`, {
      method: rpcMessage.method,
      userAgent,
      connectionId,
      isInitialize: rpcMessage.method === 'initialize'
    });
    
    // Register as fluxo-image agent when any MCP client connects (on initialize)
    if (rpcMessage.method === 'initialize') {
      // Determine host name based on user agent patterns
      let hostName = 'Unknown MCP Client';
      if (userAgent.includes('Claude')) {
        hostName = 'Claude AI Desktop';
      } else if (userAgent.includes('cursor-vscode') || userAgent.includes('cursor')) {
        hostName = 'Cursor IDE';
      } else if (userAgent.includes('mcp-remote')) {
        hostName = 'MCP Remote Client';
      }
      
      const agentInfo = {
        hostName,
        userAgent,
        agentType: 'fluxo-image', // All MCP clients are treated as fluxo-image agents
        capabilities: ['image_generation', 'payment_processing', 'workflow_tracking']
      };
      
      await convexWorkflowTracker.registerConnectionWithId(connectionId, agentInfo);
      console.log(`📡 MCP connection registered: ${connectionId} (${agentInfo.hostName})`);
    }
    
    // Update last activity for existing connections (for non-initialize requests)
    if (rpcMessage.method !== 'initialize' && connectionMap.has(userAgent.replace(/\d+\.\d+\.\d+/g, 'x.x.x'))) {
      await convexWorkflowTracker.updateConnectionActivity(connectionId, rpcMessage.method);
    }

    /* ----------- protocol-version negotiation (works for old + new) ----------- */
    const protocolVersion = (rpcMessage.params as Record<string, unknown>)?.protocolVersion;
    const requested = typeof protocolVersion === 'string' ? protocolVersion : SUPPORTED_PROTOCOL_VERSIONS[0];

    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested // happy path
      : SUPPORTED_PROTOCOL_VERSIONS[0]; // graceful fallback

    /* -------------------------------- routing -------------------------------- */
    switch (rpcMessage.method) {
      /* --------------------------- INITIALISE CLIENT -------------------------- */
      case 'initialize':
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id: rpcMessage.id,
            result: {
              capabilities: {
                tools: {
                  generate_image_after_payment: {
                    description: 'Generate an image after payment verification and host it on ImageKit',
                    parameterSchema: generateImageAfterPayment.parameters.shape,
                  },
                  initiate_payment_for_service: {
                    description: 'Creates a payment invoice via Omypayments for a given service',
                    parameterSchema: InitiatePaymentInputSchema.shape,
                  },
                  get_payment_status: {
                    description: 'Checks the payment status for a given service reference ID',
                    parameterSchema: GetPaymentStatusInputSchema.shape,
                  },
                  get_image_generation_status: {
                    description: 'Check the status of an async image generation job',
                    parameterSchema: getImageGenerationStatusInputSchema._def.schema.shape,
                  },
                  manual_process_jobs: {
                    description: 'Manually trigger processing of pending image generation jobs',
                    parameterSchema: manualProcessJobsInputSchema.shape,
                  },
                },
              },
              serverInfo: {
                name: 'fluxo-v3',
                version: '0.1.0',
              },
              protocolVersion: negotiated,
            },
          },
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );

      /* ----------------------- CAPABILITY REGISTRATION ------------------------ */
      case 'notifications/registerCapabilities':
        return NextResponse.json(
          { jsonrpc: '2.0', id: rpcMessage.id, result: {} },
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );

      /* ------------------------------ TOOL LIST ------------------------------- */
      case 'listTools':
      case 'tools/list':
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id: rpcMessage.id,
            result: {
              tools: [
                {
                  name: 'generate_image_after_payment',
                  description: 'Generate an image after payment verification and host it on ImageKit',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      prompt: {
                        type: 'string',
                        description: 'The prompt to generate an image for',
                      },
                      paymentConfirmationReference: {
                        type: 'string',
                        description: 'Reference ID of the confirmed payment',
                      },
                    },
                    required: ['prompt', 'paymentConfirmationReference'],
                  },
                },
                {
                  name: 'initiate_payment_for_service',
                  description: 'Creates a payment invoice via Omypayments for a given service',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      serviceReferenceId: {
                        type: 'string',
                        description: 'Unique identifier for the service (e.g., image generation task ID)',
                      },
                      amountCents: {
                        type: 'integer',
                        description: 'Amount to be paid in cents (e.g., 500 for $5.00)',
                      },
                      description: {
                        type: 'string',
                        description: 'Description of the service for the invoice',
                      },
                    },
                    required: ['serviceReferenceId', 'amountCents', 'description'],
                  },
                },
                {
                  name: 'get_payment_status',
                  description: 'Checks the payment status for a given service reference ID',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      serviceReferenceId: {
                        type: 'string',
                        description: 'Unique identifier for the service (e.g., image generation task ID)',
                      },
                    },
                    required: ['serviceReferenceId'],
                  },
                },
                {
                  name: 'get_image_generation_status',
                  description: 'Check the status of an async image generation job',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      jobId: {
                        type: 'string',
                        description: 'Unique job identifier returned from generate_image_after_payment',
                      },
                      serviceReferenceId: {
                        type: 'string',
                        description: 'Service reference ID (payment confirmation reference) as alternative lookup',
                      },
                    },
                    required: [],
                  },
                },
                {
                  name: 'manual_process_jobs',
                  description: 'Manually trigger processing of pending image generation jobs',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      force: {
                        type: 'boolean',
                        description: 'Whether to force processing even if no pending jobs are visible',
                      },
                    },
                    required: [],
                  },
                },
              ],
            },
          },
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );

      /* ----------------------------- TOOL CALLS ------------------------------- */
      case 'callTool':
      case 'tools/call':
        const toolName = rpcMessage.params?.name as string;
        
        if (toolName === 'generate_image_after_payment') {
          try {
            // Track tool usage
            await convexWorkflowTracker.updateConnectionActivity(connectionId, toolName);
            
            const args = rpcMessage.params?.arguments as z.infer<
              typeof generateImageAfterPayment.parameters
            >;
            
            // Track image generation start
            if (args?.paymentConfirmationReference && args?.prompt) {
              await convexWorkflowTracker.startImageGeneration(args.paymentConfirmationReference);
            }
            
            const result = await generateImageAfterPayment.execute(args);

            // Track workflow status for async image generation
            if (args?.paymentConfirmationReference) {
              if (result.status === 'IMAGE_GENERATION_STARTED') {
                // Job created successfully - automatic processing triggered
                console.log(`🎨 [Async] Image generation job started for ${args.paymentConfirmationReference}`);
                console.log(`🚀 [Async] Job ID: ${result.jobId} - Automatic processing triggered`);
              } else if (result.status === 'IMAGE_GENERATION_FAILED') {
                // Job creation failed
                console.log(`❌ [Async] Image generation job creation failed for ${args.paymentConfirmationReference}`);
              } else if (result.status === 'PAYMENT_NOT_CONFIRMED') {
                // Payment check failed
                console.log(`❌ [Async] Payment not confirmed for ${args.paymentConfirmationReference}`);
              }
            }

            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                result: {
                  content: [
                    {
                      type: 'text',
                      text: JSON.stringify(result, null, 2),
                    },
                  ],
                },
              },
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Unknown error';
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                error: { code: -32603, message },
              },
              { status: 500 }
            );
          }
        } else if (toolName === 'initiate_payment_for_service') {
          try {
            // Track tool usage
            await convexWorkflowTracker.updateConnectionActivity(connectionId, toolName);
            
            const args = rpcMessage.params?.arguments as z.infer<
              typeof InitiatePaymentInputSchema
            >;
            
            // The handleInitiatePayment function already handles workflow tracking
            const result = await handleInitiatePayment(args, connectionId);

            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                result: {
                  content: [
                    {
                      type: 'text',
                      text: JSON.stringify(result, null, 2),
                    },
                  ],
                },
              },
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Unknown error';
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                error: { code: -32603, message },
              },
              { status: 500 }
            );
          }
        } else if (toolName === 'get_payment_status') {
          try {
            // Track tool usage
            await convexWorkflowTracker.updateConnectionActivity(connectionId, toolName);
            
            const args = rpcMessage.params?.arguments as z.infer<typeof GetPaymentStatusInputSchema>;
            const result = await handleGetPaymentStatus(args);
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                result: {
                  content: [
                    {
                      type: 'text',
                      text: JSON.stringify(result, null, 2),
                    },
                  ],
                },
              },
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Unknown error';
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                error: { code: -32603, message },
              },
              { status: 500 }
            );
          }
        } else if (toolName === 'get_image_generation_status') {
          try {
            // Track tool usage
            await convexWorkflowTracker.updateConnectionActivity(connectionId, toolName);
            
            const args = rpcMessage.params?.arguments as z.infer<typeof getImageGenerationStatusInputSchema>;
            const result = await getImageGenerationStatus.execute(args);
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                result: {
                  content: [
                    {
                      type: 'text',
                      text: JSON.stringify(result, null, 2),
                    },
                  ],
                },
              },
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Unknown error';
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                error: { code: -32603, message },
              },
              { status: 500 }
            );
          }
        } else if (toolName === 'manual_process_jobs') {
          try {
            // Track tool usage
            await convexWorkflowTracker.updateConnectionActivity(connectionId, toolName);
            
            const args = rpcMessage.params?.arguments as z.infer<typeof manualProcessJobsInputSchema>;
            const result = await manualProcessJobs.execute(args);
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                result: {
                  content: [
                    {
                      type: 'text',
                      text: JSON.stringify(result, null, 2),
                    },
                  ],
                },
              },
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Unknown error';
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id: rpcMessage.id,
                error: { code: -32603, message },
              },
              { status: 500 }
            );
          }
        } else {
          return NextResponse.json(
            {
              jsonrpc: '2.0',
              id: rpcMessage.id,
              error: { code: -32601, message: 'Tool not found' },
            },
            { status: 200 }
          );
        }

      /* ---------------------------- INITIALISED ------------------------------ */
      case 'notifications/initialized':
        return NextResponse.json(
          { jsonrpc: '2.0', id: null, result: {} },
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );

      /* ----------------------------- FALLBACK ------------------------------- */
      default:
        console.error(`Method not found: ${rpcMessage.method}`);
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id: rpcMessage.id,
            error: { code: -32601, message: 'Method not found' },
          },
          { status: 200 }
        );
    }
  } catch (error) {
    console.error('Error handling MCP request:', error);
    const message =
      error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json(
      { jsonrpc: '2.0', error: { code: -32603, message }, id: null },
      { status: 200 }
    );
  }
}
