# Fluxo-V3 Architecture Diagram

## System Architecture Overview

```mermaid
graph TB
    %% Clients
    subgraph "MCP Clients"
        Claude[Claude AI Desktop]
        Cursor[Cursor IDE]
        Remote[MCP Remote Client]
    end
    
    %% MCP Server
    subgraph "MCP Server"
        MCP[MCP Server<br/>mcp/server.ts]
        
        subgraph "MCP Tools"
            T1[initiate_payment_for_service]
            T2[get_payment_status]
            T3[generate_image_after_payment]
            T4[get_image_generation_status]
            T5[manual_process_jobs]
        end
    end
    
    %% Application Layer
    subgraph "Next.js Application"
        subgraph "Frontend"
            Dashboard[Dashboard UI<br/>app/dashboard/page.tsx]
            Components[Dashboard Components<br/>- SystemMetricsOverview<br/>- TransactionStatusTable<br/>- PlaceholderPanel]
        end
        
        subgraph "API Routes"
            LiveData[Live Data API<br/>app/api/dashboard/live-data/route.ts]
            Webhook[Omypayments Webhook<br/>app/api/omypayments-webhook/route.ts]
            ProcessJobs[Process Jobs API<br/>app/api/process-jobs/route.ts]
        end
    end
    
    %% Database Layer
    subgraph "Convex Database"
        subgraph "Tables"
            Payments[payments]
            ImageJobs[imageGenerationJobs]
            Connections[mcpConnections]
            Workflows[workflows]
            Steps[workflowSteps]
            History[statusHistory]
        end
        
        subgraph "Functions"
            WF[workflows.ts<br/>- createPayment<br/>- updatePaymentStatus<br/>- createImageJob<br/>- etc.]
        end
    end
    
    %% External Services
    subgraph "External Services"
        Omypayments[Omypayments API]
        OpenAI[OpenAI DALL-E]
        ImageKit[ImageKit CDN]
    end
    
    %% Service Clients
    subgraph "Service Clients"
        OmyClient[OmypaymentsClient<br/>lib/omypaymentsClient.ts]
        ImageService[ImageService<br/>lib/imageService.ts]
        IKService[ImageKitService<br/>lib/imagekitService.ts]
    end
    
    %% Connections
    Claude --> MCP
    Cursor --> MCP
    Remote --> MCP
    
    MCP --> T1
    MCP --> T2
    MCP --> T3
    MCP --> T4
    MCP --> T5
    
    T1 --> WF
    T2 --> WF
    T3 --> WF
    T4 --> WF
    T5 --> ProcessJobs
    
    WF --> Payments
    WF --> ImageJobs
    WF --> Connections
    WF --> Workflows
    WF --> Steps
    WF --> History
    
    Dashboard --> LiveData
    LiveData --> WF
    
    OmyClient --> Omypayments
    ImageService --> OpenAI
    IKService --> ImageKit
    
    T1 --> OmyClient
    T3 --> ImageService
    ProcessJobs --> ImageService
    ImageService --> IKService
    
    Omypayments --> Webhook
    Webhook --> WF
    
    %% Styling
    classDef client fill:#e1d5ff,stroke:#9b7dff,stroke-width:2px
    classDef external fill:#bde0ff,stroke:#6bb6ff,stroke-width:2px
    classDef frontend fill:#c8f7c5,stroke:#6bb063,stroke-width:2px
    classDef api fill:#ffcc99,stroke:#ff9933,stroke-width:2px
    classDef database fill:#ffb3d9,stroke:#ff66b3,stroke-width:2px
    classDef service fill:#b3ffb3,stroke:#66ff66,stroke-width:2px
    
    class Claude,Cursor,Remote client
    class Omypayments,OpenAI,ImageKit external
    class Dashboard,Components frontend
    class LiveData,Webhook,ProcessJobs api
    class Payments,ImageJobs,Connections,Workflows,Steps,History database
    class OmyClient,ImageService,IKService service
```

## Data Flow Sequences

### Payment-to-Image Generation Flow

```mermaid
sequenceDiagram
    participant Agent as AI Agent
    participant MCP as MCP Server
    participant Conv as Convex DB
    participant Omy as Omypayments
    participant OAI as OpenAI
    participant IK as ImageKit
    participant Dash as Dashboard
    
    Agent->>MCP: initiate_payment_for_service
    MCP->>Conv: createPayment()
    MCP->>Omy: createInvoice()
    Omy-->>MCP: payment link
    MCP-->>Agent: payment details
    
    Note over Agent: User completes payment
    
    Omy->>Webhook: Payment completed
    Webhook->>Conv: updatePaymentStatus()
    
    Agent->>MCP: generate_image_after_payment
    MCP->>Conv: Check payment status
    MCP->>Conv: createImageJob()
    MCP-->>Agent: job created
    
    loop Async Processing
        ProcessJobs->>Conv: getPendingJobs()
        ProcessJobs->>OAI: Generate image
        OAI-->>ProcessJobs: Image data
        ProcessJobs->>IK: Upload image
        IK-->>ProcessJobs: CDN URL
        ProcessJobs->>Conv: updateJobStatus()
    end
    
    Agent->>MCP: get_image_generation_status
    MCP->>Conv: getImageJob()
    MCP-->>Agent: Image URL
    
    Dash->>Conv: Live updates
    Conv-->>Dash: Current status
```

### Connection and Workflow Tracking

```mermaid
stateDiagram-v2
    [*] --> Connected: MCP Client Connects
    Connected --> Active: Start Activity
    Active --> Active: Tool Calls
    Active --> Idle: No Activity
    Idle --> Active: Resume Activity
    Idle --> Disconnected: Timeout
    Active --> Disconnected: Client Disconnect
    Disconnected --> [*]
    
    state Workflow {
        [*] --> PaymentInitiated
        PaymentInitiated --> PaymentPending: Create Invoice
        PaymentPending --> PaymentCompleted: Webhook Received
        PaymentPending --> PaymentFailed: Timeout/Cancel
        PaymentCompleted --> ImageGenPending: Start Generation
        ImageGenPending --> ImageGenProcessing: Job Picked Up
        ImageGenProcessing --> ImageGenCompleted: Upload Complete
        ImageGenProcessing --> ImageGenFailed: Error
        ImageGenCompleted --> [*]
        ImageGenFailed --> [*]
        PaymentFailed --> [*]
    }
```

### Dashboard Real-time Updates

```mermaid
graph LR
    subgraph "Dashboard Components"
        Overview[System Overview]
        Agents[Agent Connections]
        WFlow[Workflows]
        Trans[Transactions]
    end
    
    subgraph "Live Data Flow"
        Timer[15s Timer] --> API[Live Data API]
        API --> Query[Convex Queries]
        Query --> Metrics[getSystemMetrics]
        Query --> Conns[getActiveConnections]
        Query --> WFs[getWorkflows]
        Query --> Pays[getPayments]
    end
    
    Metrics --> Overview
    Conns --> Agents
    WFs --> WFlow
    Pays --> Trans
    
    style Timer fill:#ff9999
    style API fill:#99ccff
```

## Key Architecture Decisions

1. **MCP Protocol Implementation**
   - Enables AI agents to discover and use payment/image generation tools
   - JSON-RPC based communication
   - Stateless tool design for scalability

2. **Async Image Generation**
   - Jobs queued in database for reliability
   - Background processing prevents timeout
   - Status polling for completion tracking

3. **Convex Database**
   - Real-time updates without polling overhead
   - Strong consistency for payment tracking
   - Indexed queries for performance

4. **Service Separation**
   - Clean interfaces between payment, image generation, and storage
   - Each service has dedicated client library
   - Webhook-based payment notifications

5. **Dashboard Monitoring**
   - Real-time visibility into system health
   - Connection tracking for active agents
   - Workflow visualization for debugging

## Security Considerations

```mermaid
graph TB
    subgraph "Security Layers"
        Auth[API Key Authentication]
        Val[Input Validation<br/>Zod Schemas]
        Env[Environment Variables<br/>for Secrets]
        Hook[Webhook Verification]
    end
    
    subgraph "Protected Resources"
        OAPI[OpenAI API Key]
        OMYAPI[Omypayments API Key]
        IKAPI[ImageKit Keys]
        CONV[Convex Deployment]
    end
    
    Auth --> MCP
    Val --> MCP
    Env --> OAPI
    Env --> OMYAPI
    Env --> IKAPI
    Env --> CONV
    Hook --> Webhook
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Production Environment"
        Vercel[Vercel<br/>Next.js App]
        ConvexCloud[Convex Cloud<br/>Database]
        
        subgraph "External Services"
            OmyProd[Omypayments<br/>Production]
            OpenAIProd[OpenAI API]
            IKProd[ImageKit CDN]
        end
    end
    
    subgraph "Development Environment"
        Local[Local Dev Server<br/>pnpm dev]
        ConvexDev[Convex Dev<br/>Instance]
        
        subgraph "Sandbox Services"
            OmySandbox[Omypayments<br/>Sandbox]
            OpenAIDev[OpenAI API<br/>Dev Key]
            IKDev[ImageKit<br/>Test Account]
        end
    end
    
    Local --> ConvexDev
    Local --> OmySandbox
    Local --> OpenAIDev
    Local --> IKDev
    
    Vercel --> ConvexCloud
    Vercel --> OmyProd
    Vercel --> OpenAIProd
    Vercel --> IKProd
```

## Future Architecture Considerations

- **Scaling**: Add queue service (Redis/RabbitMQ) for high-volume image processing
- **Caching**: Implement CDN caching for frequently accessed images
- **Multi-tenancy**: Extend schema to support multiple merchant accounts
- **Analytics**: Add event tracking for conversion funnel analysis
- **Resilience**: Implement circuit breakers for external service calls