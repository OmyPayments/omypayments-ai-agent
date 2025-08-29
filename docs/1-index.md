# Fluxo-V3 Technical Documentation

## Overview

Fluxo-V3 is an AI Agent Payment Framework that demonstrates autonomous service orchestration with conditional delivery mechanisms. The system enables AI agents to request services (like image generation) that are only fulfilled after successful payment verification, showcasing real-world value exchange between AI systems and service providers.

## Purpose

This prototype demonstrates key capabilities for the future of AI agent ecosystems:

- **Autonomous Agent Orchestration**: AI agents managing multi-step workflows independently
- **Service Discovery via MCP**: Agents discovering and utilizing tools through the Model Context Protocol
- **Conditional Service Delivery**: Services delivered only after payment verification
- **Unified Service Provider**: Combining payment processing with content generation
- **Value Exchange Simulation**: Complete workflow from request through payment to delivery

## Documentation Structure

### Core Documentation

1. **[Getting Started](./getting-started.md)** - Installation, setup, and quick start guide
2. **[System Design](./system-design.md)** - Architecture overview and design decisions
3. **[API Reference](./api-reference.md)** - Detailed API documentation for all endpoints and tools
4. **[Development Guide](./development-guide.md)** - Contributing guidelines and development workflow
5. **[Deployment Guide](./deployment-guide.md)** - Production deployment instructions

### Architecture Diagrams

1. **[Architecture Overview](./architecture-diagram.md)** - High-level system architecture
2. **[Detailed Architecture V3](./arch-3.md)** - Component interactions and data flow
3. **[Architecture V4](./architecture-4.md)** - Comprehensive Mermaid diagrams with sequences

## Key Features

### 1. Model Context Protocol (MCP) Integration
- Standardized tool discovery for AI agents
- JSON-RPC based communication
- Five core tools for payment and image generation workflows

### 2. Payment Processing
- Integration with Omypayments API
- Multi-cryptocurrency support
- Webhook-based payment verification
- Real-time status tracking

### 3. Image Generation Service
- OpenAI DALL-E integration
- Asynchronous job processing
- ImageKit CDN for storage and delivery
- Status polling for completion tracking

### 4. Real-time Dashboard
- Live system metrics
- Active agent connection monitoring
- Workflow visualization
- Transaction history

### 5. Persistent Storage
- Convex database for all system data
- Real-time updates without polling
- Indexed queries for performance
- Complete audit trail

## Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Runtime** | Node.js + TypeScript | Core application runtime |
| **Framework** | Next.js 14 | Full-stack React framework |
| **Database** | Convex | Real-time, reactive database |
| **MCP Server** | Custom TypeScript | Model Context Protocol implementation |
| **Payment** | Omypayments API | Cryptocurrency payment processing |
| **AI Service** | OpenAI API | DALL-E image generation |
| **CDN** | ImageKit | Image storage and delivery |
| **Testing** | Vitest + Playwright | Unit, integration, and E2E tests |
| **Deployment** | Vercel + Convex Cloud | Production hosting |

## Getting Help

- For setup issues, see [Getting Started](./getting-started.md)
- For API questions, see [API Reference](./api-reference.md)
- For common problems, see [Troubleshooting](./troubleshooting.md)
- For contributions, see [Development Guide](./development-guide.md)

## License

This project is proprietary software. See LICENSE file for details.