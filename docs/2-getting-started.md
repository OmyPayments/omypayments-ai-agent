# Getting Started with Fluxo-V3

This guide will help you set up and run the Fluxo-V3 AI Agent Payment Framework in your local development environment.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18.0.0 or higher)
- **pnpm** (v8.0.0 or higher)
- **Git** for version control
- A code editor (VS Code recommended)

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/fluxo-v3.git
cd fluxo-v3
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Set Up Environment Variables

Create a `.env.local` file in the project root:

```bash
cp .env.example .env.local
```

Configure the following environment variables:

```env
# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key

# ImageKit Configuration  
IMAGEKIT_PUBLIC_KEY=your-imagekit-public-key
IMAGEKIT_PRIVATE_KEY=your-imagekit-private-key
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your-endpoint

# Omypayments Configuration
OMYPAYMENTS_API_KEY=your-omypayments-api-key
OMYPAYMENTS_API_URL=https://api.omypayments.com

# Convex Configuration
CONVEX_DEPLOYMENT=your-convex-deployment-url
NEXT_PUBLIC_CONVEX_URL=your-public-convex-url
```

### 4. Set Up Convex Database

Install the Convex CLI:

```bash
pnpm exec convex dev
```

This will:
- Create a new Convex project (or connect to existing)
- Deploy your schema and functions
- Set up real-time synchronization

### 5. Configure External Services

#### OpenAI Setup
1. Create an account at [OpenAI Platform](https://platform.openai.com)
2. Generate an API key from the dashboard
3. Ensure you have credits for DALL-E image generation

#### ImageKit Setup
1. Sign up at [ImageKit.io](https://imagekit.io)
2. Create a new project
3. Copy your public/private keys and URL endpoint

#### Omypayments Setup
1. Register at [Omypayments Dashboard](https://dashboard.omypayments.com)
2. Generate an API key
3. Configure webhook URL: `https://your-domain.com/api/omypayments-webhook`
4. For development, use the sandbox environment

## Running the Application

### Development Mode

Start all services concurrently:

```bash
pnpm dev
```

This runs:
- Next.js development server on `http://localhost:3000`
- Convex development sync
- TypeScript type checking

### Running Tests

```bash
# Run all tests
pnpm test

# Run specific test suites
pnpm test:unit       # Unit tests only
pnpm test:integration # Integration tests
pnpm test:e2e        # End-to-end tests

# Run tests in watch mode
pnpm test:watch

# Generate coverage report
pnpm test:coverage
```

### Code Quality Checks

Always run these before committing:

```bash
# Lint check
pnpm lint

# Type check
pnpm exec tsc --noEmit

# Build check
pnpm build
```

## Testing the MCP Server

### 1. Install MCP Inspector

```bash
npm install -g @modelcontextprotocol/inspector
```

### 2. Start the MCP Server

```bash
pnpm mcp:dev
```

### 3. Test with MCP Inspector

```bash
mcp-inspector
```

Connect to `http://localhost:3000/mcp` and test the available tools:

- `initiate_payment_for_service`
- `get_payment_status`
- `generate_image_after_payment`
- `get_image_generation_status`
- `manual_process_jobs`

### 4. Integration with Claude Desktop

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "fluxo-v3": {
      "command": "node",
      "args": ["path/to/fluxo-v3/mcp/server.js"],
      "env": {
        "OPENAI_API_KEY": "your-key",
        "IMAGEKIT_PUBLIC_KEY": "your-key",
        "IMAGEKIT_PRIVATE_KEY": "your-key",
        "IMAGEKIT_URL_ENDPOINT": "your-endpoint",
        "OMYPAYMENTS_API_KEY": "your-key",
        "OMYPAYMENTS_API_URL": "https://api.omypayments.com",
        "CONVEX_DEPLOYMENT": "your-deployment",
        "NEXT_PUBLIC_CONVEX_URL": "your-url"
      }
    }
  }
}
```

## Quick Start Example

Here's a complete workflow to test the system:

### 1. Access the Dashboard

Navigate to `http://localhost:3000/dashboard` to monitor system activity.

### 2. Initiate a Payment (via API)

```bash
curl -X POST http://localhost:3000/api/test-payment \
  -H "Content-Type: application/json" \
  -d '{"amount": 1000, "description": "Test image generation"}'
```

### 3. Complete Payment

1. Copy the payment link from the response
2. Complete the payment using test credentials
3. Wait for webhook confirmation

### 4. Generate Image

```bash
curl -X POST http://localhost:3000/api/generate-image \
  -H "Content-Type: application/json" \
  -d '{"paymentId": "payment-id-from-step-2", "prompt": "A futuristic city"}'
```

### 5. Check Status

Monitor progress in the dashboard or query:

```bash
curl http://localhost:3000/api/job-status?jobId=job-id-from-step-4
```

## Project Structure

```
fluxo-v3/
├── app/                    # Next.js app directory
│   ├── api/               # API routes
│   └── dashboard/         # Dashboard UI
├── components/            # React components
├── convex/               # Convex backend
│   ├── schema.ts         # Database schema
│   └── workflows.ts      # Database functions
├── lib/                  # Utility libraries
├── mcp/                  # MCP server
│   ├── server.ts         # Main server file
│   └── tools/            # MCP tool implementations
├── tests/                # Test suites
└── docs/                 # Documentation
```

## Common Issues

### Convex Connection Failed
- Ensure `convex dev` is running
- Check your internet connection
- Verify environment variables

### MCP Server Not Starting
- Check all required environment variables
- Ensure Node.js version is compatible
- Look for port conflicts

### Payment Webhook Not Received
- Verify webhook URL in Omypayments dashboard
- Check ngrok tunnel for local development
- Ensure API key is valid

## Next Steps

- Explore the [API Reference](./api-reference.md) for detailed endpoint documentation
- Read the [System Design](./system-design.md) to understand the architecture
- Check [Development Guide](./development-guide.md) for contributing
- Review [Troubleshooting](./troubleshooting.md) for common issues

## Support

For issues and questions:
- Check existing [GitHub Issues](https://github.com/your-org/fluxo-v3/issues)
- Review the [Troubleshooting Guide](./troubleshooting.md)
- Contact the development team