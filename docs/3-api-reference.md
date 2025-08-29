# API Reference

This document provides detailed information about all APIs available in the Fluxo-V3 system, including MCP tools, REST endpoints, and Convex functions.

## Table of Contents

1. [MCP Tools](#mcp-tools)
2. [REST API Endpoints](#rest-api-endpoints)
3. [Convex Functions](#convex-functions)
4. [Webhook Endpoints](#webhook-endpoints)
5. [Error Handling](#error-handling)

## MCP Tools

The Model Context Protocol server exposes five tools for AI agents to interact with the payment and image generation system.

### 1. initiate_payment_for_service

Initiates a payment request for a service.

**Parameters:**
```typescript
{
  serviceName: string;      // Name of the service being purchased
  amount: number;          // Amount in USD (will be converted to cents)
  description?: string;    // Optional description of the service
}
```

**Response:**
```typescript
{
  success: boolean;
  paymentId?: string;      // Unique payment identifier
  paymentLink?: string;    // URL for payment completion
  amount?: number;         // Amount in USD
  expiresAt?: string;      // ISO timestamp for expiration
  error?: string;          // Error message if failed
}
```

**Example:**
```json
{
  "serviceName": "premium-image-generation",
  "amount": 10.00,
  "description": "Generate high-quality AI image"
}
```

### 2. get_payment_status

Retrieves the current status of a payment.

**Parameters:**
```typescript
{
  paymentId: string;       // Payment ID to check
}
```

**Response:**
```typescript
{
  success: boolean;
  status?: 'pending' | 'completed' | 'failed' | 'expired';
  paymentDetails?: {
    id: string;
    amount: number;
    currency: string;
    createdAt: string;
    completedAt?: string;
    transactionHash?: string;
  };
  error?: string;
}
```

### 3. generate_image_after_payment

Generates an image after verifying payment completion.

**Parameters:**
```typescript
{
  paymentId: string;       // Completed payment ID
  prompt: string;          // Image generation prompt
  size?: string;           // Image size (default: "1024x1024")
  quality?: string;        // Quality setting (default: "standard")
}
```

**Response:**
```typescript
{
  success: boolean;
  jobId?: string;          // Async job identifier
  status?: string;         // Initial job status
  estimatedTime?: number;  // Estimated completion time in seconds
  error?: string;
}
```

### 4. get_image_generation_status

Checks the status of an image generation job.

**Parameters:**
```typescript
{
  jobId: string;           // Job ID from generate_image_after_payment
}
```

**Response:**
```typescript
{
  success: boolean;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  imageUrl?: string;       // CDN URL when completed
  metadata?: {
    prompt: string;
    size: string;
    createdAt: string;
    completedAt?: string;
  };
  error?: string;
}
```

### 5. manual_process_jobs

Manually triggers processing of pending jobs (admin function).

**Parameters:**
```typescript
{
  maxJobs?: number;        // Maximum jobs to process (default: 10)
}
```

**Response:**
```typescript
{
  success: boolean;
  processedCount?: number;
  results?: Array<{
    jobId: string;
    status: string;
    error?: string;
  }>;
  error?: string;
}
```

## REST API Endpoints

### Dashboard API

#### GET /api/dashboard/live-data

Retrieves real-time dashboard metrics.

**Response:**
```typescript
{
  systemMetrics: {
    totalWorkflows: number;
    activeConnections: number;
    completedPayments: number;
    pendingJobs: number;
    totalRevenue: number;
    successRate: number;
  };
  activeConnections: Array<{
    id: string;
    clientInfo: string;
    connectedAt: string;
    lastActivity: string;
    status: string;
  }>;
  recentWorkflows: Array<{
    id: string;
    status: string;
    createdAt: string;
    steps: Array<WorkflowStep>;
  }>;
  recentTransactions: Array<{
    id: string;
    amount: number;
    status: string;
    createdAt: string;
    completedAt?: string;
  }>;
}
```

### Job Processing API

#### POST /api/process-jobs

Manually triggers image generation job processing.

**Headers:**
```
Content-Type: application/json
```

**Request Body:**
```typescript
{
  maxJobs?: number;        // Maximum jobs to process
}
```

**Response:**
```typescript
{
  success: boolean;
  processedCount: number;
  results: Array<{
    jobId: string;
    status: 'completed' | 'failed';
    error?: string;
  }>;
}
```

## Convex Functions

### Queries

#### getSystemMetrics

Retrieves system-wide metrics for the dashboard.

```typescript
// No arguments required
const metrics = await ctx.runQuery(api.workflows.getSystemMetrics);
```

#### getPayment

Retrieves a specific payment by ID.

```typescript
const payment = await ctx.runQuery(api.workflows.getPayment, {
  paymentId: "payment_123"
});
```

#### getImageJob

Retrieves an image generation job by ID.

```typescript
const job = await ctx.runQuery(api.workflows.getImageJob, {
  jobId: "job_123"
});
```

### Mutations

#### createPayment

Creates a new payment record.

```typescript
const payment = await ctx.runMutation(api.workflows.createPayment, {
  amount: 1000,           // Amount in cents
  currency: "USD",
  serviceName: "image-generation",
  description: "AI image generation service"
});
```

#### updatePaymentStatus

Updates the status of an existing payment.

```typescript
await ctx.runMutation(api.workflows.updatePaymentStatus, {
  paymentId: "payment_123",
  status: "completed",
  transactionHash: "0x123...",
  completedAt: Date.now()
});
```

#### createImageGenerationJob

Creates a new image generation job.

```typescript
const job = await ctx.runMutation(api.workflows.createImageGenerationJob, {
  paymentId: "payment_123",
  prompt: "A beautiful sunset",
  size: "1024x1024",
  quality: "standard"
});
```

## Webhook Endpoints

### POST /api/omypayments-webhook

Receives payment status updates from Omypayments.

**Headers:**
```
Content-Type: application/json
X-Webhook-Signature: <signature>
```

**Request Body:**
```typescript
{
  id: string;              // Invoice ID
  status: string;          // Payment status
  usdAmount: string;       // Amount in USD
  cryptoAmount?: string;   // Amount in cryptocurrency
  crypto?: {
    symbol: string;
    decimals: number;
  };
  network?: {
    chainId: string;
    symbol: string;
  };
  transfer?: {
    from: string;          // Sender address
    hash: string;          // Transaction hash
  };
}
```

**Response:**
```typescript
{
  success: boolean;
  message: string;
}
```

## Error Handling

All APIs follow a consistent error response format:

### Error Response Structure

```typescript
{
  success: false,
  error: string;           // Human-readable error message
  code?: string;           // Error code for programmatic handling
  details?: any;           // Additional error context
}
```

### Common Error Codes

| Code | Description | HTTP Status |
|------|-------------|------------|
| `INVALID_PAYMENT_ID` | Payment ID not found or invalid | 404 |
| `PAYMENT_NOT_COMPLETED` | Payment is not in completed state | 400 |
| `PAYMENT_EXPIRED` | Payment link has expired | 400 |
| `INSUFFICIENT_FUNDS` | Payment amount insufficient | 400 |
| `JOB_NOT_FOUND` | Image generation job not found | 404 |
| `GENERATION_FAILED` | Image generation failed | 500 |
| `INVALID_PROMPT` | Prompt violates content policy | 400 |
| `RATE_LIMIT_EXCEEDED` | Too many requests | 429 |
| `INTERNAL_ERROR` | Server error | 500 |

### Error Handling Best Practices

1. **Always check the `success` field** before processing responses
2. **Implement exponential backoff** for retries on 5xx errors
3. **Log error details** for debugging but don't expose to end users
4. **Handle specific error codes** for better user experience

### Example Error Handling

```typescript
try {
  const response = await mcpClient.call('generate_image_after_payment', {
    paymentId: 'payment_123',
    prompt: 'A serene landscape'
  });
  
  if (!response.success) {
    switch (response.code) {
      case 'PAYMENT_NOT_COMPLETED':
        console.log('Please complete payment first');
        break;
      case 'INVALID_PROMPT':
        console.log('Prompt contains prohibited content');
        break;
      default:
        console.log('Error:', response.error);
    }
  }
} catch (error) {
  console.error('Network or server error:', error);
}
```

## Rate Limits

| Endpoint | Rate Limit | Window |
|----------|------------|---------|
| MCP Tools | 100 requests | 1 minute |
| Dashboard API | 60 requests | 1 minute |
| Process Jobs | 10 requests | 1 minute |
| Webhooks | 1000 requests | 1 minute |

Exceeded rate limits return HTTP 429 with retry-after header.

## Authentication

Currently, the system uses API key authentication for external services:

- **Omypayments**: API key in request header
- **OpenAI**: API key in environment variable
- **ImageKit**: Public/private key pair

MCP connections are authenticated via the MCP protocol handshake.

## Versioning

The API uses URL versioning for major versions:
- Current version: `/api/v1/`
- Legacy support: Not applicable (v1 is initial release)

Breaking changes will result in a new API version with deprecation notices.