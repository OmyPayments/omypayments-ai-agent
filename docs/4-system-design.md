# System Design and Architecture

This document outlines the architectural decisions, design patterns, and technical implementation details of the Fluxo-V3 AI Agent Payment Framework.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Design Principles](#design-principles)
3. [Core Components](#core-components)
4. [Data Flow Architecture](#data-flow-architecture)
5. [Security Architecture](#security-architecture)
6. [Scalability Considerations](#scalability-considerations)
7. [Design Decisions](#design-decisions)
8. [Future Architecture](#future-architecture)

## Architecture Overview

Fluxo-V3 follows a microservices-inspired architecture with clear separation of concerns:

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   AI Agents     │────▶│   MCP Server     │────▶│  Service Layer  │
│  (Claude, etc)  │     │  (Protocol Layer) │     │   (Business)    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                                                           │
                                ┌──────────────────────────┼──────────────────┐
                                │                          │                  │
                        ┌───────▼────────┐      ┌─────────▼────────┐ ┌───────▼────────┐
                        │ Payment Service│      │ Image Generation │ │   Dashboard    │
                        │  (Omypayments) │      │ (OpenAI + IKit)  │ │   (Next.js)    │
                        └────────────────┘      └──────────────────┘ └────────────────┘
                                │                          │                  │
                                └──────────────────────────┼──────────────────┘
                                                           │
                                                  ┌────────▼────────┐
                                                  │   Convex DB     │
                                                  │  (Persistence)  │
                                                  └─────────────────┘
```

## Design Principles

### 1. **Separation of Concerns**
- Protocol layer (MCP) is isolated from business logic
- Each service has a dedicated client library
- Database access is centralized through Convex functions

### 2. **Asynchronous by Design**
- Long-running operations (image generation) are queued
- Status polling instead of blocking operations
- Webhook-based external service integration

### 3. **Fail-Safe Architecture**
- Every operation has defined failure modes
- Graceful degradation when services are unavailable
- Comprehensive error tracking and recovery

### 4. **Real-time First**
- Convex provides real-time data synchronization
- Dashboard updates without manual refresh
- Connection status tracking for monitoring

### 5. **Security by Default**
- API keys stored in environment variables
- Input validation at every layer
- Webhook signature verification

## Core Components

### 1. MCP Server (`mcp/server.ts`)

**Purpose**: Protocol adapter for AI agent communication

**Key Design Decisions**:
- Stateless tool design for horizontal scaling
- Consistent JSON response format
- Built-in connection tracking
- Error boundaries for each tool

**Implementation Details**:
```typescript
interface MCPTool {
  name: string;
  description: string;
  inputSchema: z.ZodSchema;
  handler: (args: any) => Promise<ToolResponse>;
}

interface ToolResponse {
  success: boolean;
  data?: any;
  error?: string;
}
```

### 2. Convex Database Layer

**Purpose**: Centralized data persistence and real-time synchronization

**Schema Design**:
```typescript
// Normalized schema with clear relationships
payments: {
  id: string;
  amount: number;
  status: PaymentStatus;
  externalId?: string;
  workflowId?: string;
}

imageGenerationJobs: {
  id: string;
  paymentId: string;
  status: JobStatus;
  prompt: string;
  imageUrl?: string;
}
```

**Key Patterns**:
- Optimistic updates for UI responsiveness
- Indexed queries for performance
- Audit trail via statusHistory table
- Soft deletes for data recovery

### 3. Service Integration Layer

**Payment Service (Omypayments)**:
- Adapter pattern for API abstraction
- Retry logic with exponential backoff
- Webhook verification for security
- State machine for payment lifecycle

**Image Generation (OpenAI + ImageKit)**:
- Queue-based processing model
- Two-phase generation: create → upload
- CDN integration for scalability
- Content policy enforcement

### 4. Dashboard System

**Architecture**:
- Server-side rendering with Next.js
- Client-side polling for live updates
- Component-based UI architecture
- Responsive design patterns

**State Management**:
```typescript
// Polling-based real-time updates
useEffect(() => {
  const interval = setInterval(fetchData, 15000);
  return () => clearInterval(interval);
}, []);
```

## Data Flow Architecture

### Payment Flow State Machine

```
┌──────┐      ┌─────────┐      ┌───────────┐      ┌───────────┐
│ NEW  │─────▶│ PENDING │─────▶│ COMPLETED │      │  EXPIRED  │
└──────┘      └─────────┘      └───────────┘      └───────────┘
                   │                                      ▲
                   └──────────────────────────────────────┘
```

### Image Generation Pipeline

```
┌─────────────┐     ┌────────────┐     ┌─────────────┐     ┌───────────┐
│   QUEUED    │────▶│ PROCESSING │────▶│  UPLOADING  │────▶│ COMPLETED │
└─────────────┘     └────────────┘     └─────────────┘     └───────────┘
       │                   │                    │                  │
       └───────────────────┴────────────────────┴──────────────────┘
                                       │
                                   ┌───▼────┐
                                   │ FAILED │
                                   └────────┘
```

### Workflow Tracking

Each user interaction creates a workflow with multiple steps:

```typescript
interface Workflow {
  id: string;
  type: 'payment_to_image';
  status: WorkflowStatus;
  createdAt: number;
  steps: WorkflowStep[];
}

interface WorkflowStep {
  name: string;
  status: StepStatus;
  startedAt: number;
  completedAt?: number;
  error?: string;
}
```

## Security Architecture

### 1. **Authentication Layers**

```
External Services          Internal Services         Client Access
─────────────────         ─────────────────         ─────────────
API Key Auth              Environment Vars          MCP Protocol
(Omypayments)            (Service Clients)         (AI Agents)
                         
Webhook Signatures        Convex Auth              Dashboard
(HMAC Verification)      (Deploy Keys)            (Public Read)
```

### 2. **Input Validation**

- **MCP Layer**: Zod schemas for all tool inputs
- **API Layer**: Request validation middleware
- **Database Layer**: Convex validators
- **Service Layer**: Business logic validation

### 3. **Secret Management**

```typescript
// Environment variable hierarchy
PRODUCTION: Vercel encrypted env vars
DEVELOPMENT: .env.local (gitignored)
TESTING: Mock secrets in test environment
```

## Scalability Considerations

### 1. **Horizontal Scaling**

- **MCP Server**: Stateless design allows multiple instances
- **API Routes**: Serverless functions scale automatically
- **Job Processing**: Queue-based system supports workers

### 2. **Performance Optimizations**

```typescript
// Database indexing strategy
.index("by_payment_and_status", ["paymentId", "status"])
.index("by_created_at", ["createdAt"])
.index("by_workflow", ["workflowId"])
```

### 3. **Caching Strategy**

- **Image CDN**: ImageKit provides global edge caching
- **Database**: Convex query caching
- **API Responses**: HTTP caching headers

### 4. **Rate Limiting**

```typescript
// Implemented at multiple levels
MCP Tools: 100 req/min per connection
API Routes: 60 req/min per IP
Webhooks: 1000 req/min total
External APIs: Respect provider limits
```

## Design Decisions

### 1. **Why MCP Protocol?**

**Decision**: Use Model Context Protocol for AI agent communication

**Rationale**:
- Standardized tool discovery
- Language-agnostic protocol
- Future-proof for multi-agent systems
- Clean separation from business logic

**Trade-offs**:
- Additional protocol layer complexity
- Limited to MCP-compatible clients

### 2. **Why Convex Database?**

**Decision**: Use Convex instead of traditional database + Redis

**Rationale**:
- Built-in real-time synchronization
- No separate caching layer needed
- Strong consistency guarantees
- Simplified deployment

**Trade-offs**:
- Vendor lock-in
- Learning curve for developers
- Limited to Convex query patterns

### 3. **Why Async Job Processing?**

**Decision**: Queue jobs instead of synchronous processing

**Rationale**:
- Prevents timeout on long operations
- Better error recovery
- Scalable to multiple workers
- Improved user experience

**Trade-offs**:
- Additional complexity
- Status polling required
- Delayed gratification

### 4. **Why Webhook-based Payments?**

**Decision**: Use webhooks instead of polling payment status

**Rationale**:
- Real-time payment updates
- Reduced API calls
- Industry standard pattern
- Better for user experience

**Trade-offs**:
- Webhook endpoint security
- Potential missed webhooks
- Additional infrastructure

## Future Architecture

### Phase 1: Enhanced Scalability (Q2 2025)

```typescript
// Message queue integration
interface JobQueue {
  provider: 'redis' | 'rabbitmq';
  workers: number;
  deadLetterQueue: boolean;
}

// Distributed tracing
interface Telemetry {
  provider: 'opentelemetry';
  exporters: ['jaeger', 'prometheus'];
}
```

### Phase 2: Multi-tenancy (Q3 2025)

```typescript
// Tenant isolation
interface Tenant {
  id: string;
  apiKeys: APIKey[];
  quotas: ResourceQuotas;
  billing: BillingInfo;
}

// Resource isolation
interface ResourceQuotas {
  maxPaymentsPerMonth: number;
  maxImagesPerMonth: number;
  maxStorageGB: number;
}
```

### Phase 3: Advanced Features (Q4 2025)

- **Smart Routing**: ML-based service selection
- **Batch Processing**: Bulk image generation
- **Webhooks as a Service**: Customer webhooks
- **Analytics Dashboard**: Usage insights
- **SLA Monitoring**: Uptime tracking

### Phase 4: Platform Evolution (2026)

```typescript
// Plugin architecture
interface ServicePlugin {
  name: string;
  version: string;
  capabilities: Capability[];
  endpoints: Endpoint[];
  pricing: PricingModel;
}

// Marketplace integration
interface Marketplace {
  discover(): ServicePlugin[];
  install(pluginId: string): void;
  configure(plugin: ServicePlugin): void;
}
```

## Monitoring and Observability

### 1. **Metrics Collection**

```typescript
// Key metrics tracked
SystemMetrics {
  requestsPerMinute: number;
  errorRate: number;
  p95ResponseTime: number;
  activeConnections: number;
  queueDepth: number;
}
```

### 2. **Logging Strategy**

- **Structured Logging**: JSON format for parsing
- **Log Levels**: ERROR, WARN, INFO, DEBUG
- **Correlation IDs**: Track requests across services
- **PII Sanitization**: Remove sensitive data

### 3. **Alerting Rules**

```yaml
alerts:
  - name: HighErrorRate
    condition: errorRate > 5%
    duration: 5m
    
  - name: PaymentQueueBacklog
    condition: queueDepth > 100
    duration: 10m
    
  - name: ServiceLatency
    condition: p95ResponseTime > 3000ms
    duration: 5m
```

## Conclusion

Fluxo-V3's architecture is designed for:
- **Reliability**: Fault-tolerant with graceful degradation
- **Scalability**: Horizontal scaling at every layer
- **Maintainability**: Clear separation of concerns
- **Extensibility**: Plugin-ready architecture
- **Security**: Defense in depth approach

The system serves as a foundation for AI agent service orchestration, with a clear path for evolution into a full marketplace platform.