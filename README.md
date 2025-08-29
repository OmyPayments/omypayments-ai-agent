# OmyPayments AI Image Generator MCP Server

This is the **Image Generator MCP Server** for the OmyPayments AI Agent Payment Framework Demo. It generates images using OpenAI's DALL-E API and hosts them on [ImageKit.io](https://imagekit.io/) for fast, optimized delivery.

Deck link: https://www.figma.com/slides/69pYtBsDAAJqZqeif5M4av/fluxo-deck-v1?node-id=0-1&t=FkFPmX3lVtM0mil6-1 

## Overview

This MCP server provides image generation capabilities after payment verification:

- **Payment Verification**: Verifies payment status with the Fluxo Payment MCP Server
- **AI Image Generation**: Uses OpenAI's `gpt-image-1` model to generate images
- **ImageKit Hosting**: Uploads generated images to ImageKit for optimized delivery
- **Public URLs**: Returns public ImageKit URLs instead of base64 data URIs

## Architecture

```
Claude AI Desktop (MCP Host)
           ↓
    MCP Tool Call
           ↓
OmyPayments-Image Server
           ↓
  Payment Verification → OmyPayments-Payment Server
           ↓
   OpenAI Image Generation
           ↓
   ImageKit Upload & Hosting
           ↓
   Return Public URL
```

## Features

### MCP Tools

- **`generate_image_after_payment`**: Generates and hosts images after payment verification
  - **Input**: `prompt` (string), `paymentConfirmationReference` (string)
  - **Output**: `imageUrl` (ImageKit URL), `status` (enum)

### Image Hosting with ImageKit

- **Optimized Delivery**: ImageKit provides fast global CDN delivery
- **Automatic Optimization**: Images are automatically optimized for different devices
- **Organized Storage**: Images are stored in `/OmyPayments-generated-images` folder
- **Unique Filenames**: Generated based on prompt + timestamp

## Getting Started

### Prerequisites

1. **OpenAI API Key**: For DALL-E image generation
2. **ImageKit Account**: For image hosting ([sign up here](https://imagekit.io/))
3. **OmyPayments Payment Server**: Running on port 3001 for payment verification

### Environment Setup

Create a `.env.local` file with the following variables:

```bash
# OpenAI Configuration
OPENAI_API_KEY="your-openai-api-key"

# ImageKit Configuration  
IMAGEKIT_PUBLIC_KEY="your-imagekit-public-key"
IMAGEKIT_PRIVATE_KEY="your-imagekit-private-key"
IMAGEKIT_URL_ENDPOINT="https://ik.imagekit.io/your-endpoint"

# Payment Verification
FLUXO_PAYMENT_MCP_SERVER_URL="http://localhost:3001/api/mcp"
```

### Installation

```bash
# Install dependencies
pnpm install

# Start the development server
pnpm dev
```

The MCP server will be available at `http://localhost:3000/api/mcp`

## Testing

The project uses a comprehensive testing stack with Vitest for unit/integration tests and Playwright for end-to-end tests.

### Running All Tests

To run ALL tests in the project (unit, integration, and e2e):

```bash
# Run unit and integration tests (Vitest)
pnpm test

# Run e2e tests separately (Playwright)
pnpm test:e2e

# Or run both sequentially
pnpm test && pnpm test:e2e
```

### Test Commands

```bash
# Unit tests only (excludes integration and e2e)
pnpm test:unit

# Integration tests only
pnpm test:integration

# E2E tests with Playwright
pnpm test:e2e

# E2E tests with Playwright UI (interactive mode)
pnpm test:e2e:ui

# Run tests in watch mode (great for development)
pnpm test:watch

# Run tests with coverage report
pnpm test:coverage

# Run performance benchmarks
pnpm test:bench

# Clean up test data
pnpm test:cleanup
```

### Testing Stack

- **Unit & Integration Tests**: Vitest with React Testing Library
- **E2E Tests**: Playwright (Chromium by default)
- **Mocking**: MSW (Mock Service Worker) for API mocking
- **Coverage**: V8 provider with 85%+ coverage requirements

### Test Organization

- **Unit tests**: Co-located with source files (e.g., `lib/utils.test.ts`)
- **Integration tests**: Located in `tests/integration/`
- **E2E tests**: Located in `tests/e2e/`
- **Test utilities**: Located in `tests/__mocks__/`

### Quick Test Guide

For day-to-day development:
```bash
# During development - run tests in watch mode
pnpm test:watch

# Before committing - run all tests
pnpm test && pnpm test:e2e

# To debug failing tests - use UI mode
pnpm run test -- --ui        # For Vitest tests
pnpm test:e2e:ui            # For Playwright tests
```

### MCP Server Test

```bash
# Test the MCP server functionality
node test-mcp-server-simple.js
```

### ImageKit Integration Test

```bash
# Test ImageKit integration (requires server to be running)
node test-imagekit-integration.js
```

For more detailed testing documentation, see `tests/README.md`.

## Configuration

### ImageKit Setup

1. Sign up for an [ImageKit account](https://imagekit.io/)
2. Get your credentials from the ImageKit dashboard:
   - Public Key
   - Private Key  
   - URL Endpoint
3. Add these to your `.env.local` file

### OpenAI Setup

1. Get an [OpenAI API key](https://platform.openai.com/api-keys)
2. Ensure you have access to the `gpt-image-1` model
3. Add the API key to your `.env.local` file

## API Reference

### MCP Tool: `generate_image_after_payment`

Generates an image based on a text prompt after verifying payment.

**Input Schema:**
```json
{
  "prompt": "string - The prompt to generate an image for",
  "paymentConfirmationReference": "string - Reference ID of the confirmed payment"
}
```

**Output Schema:**
```json
{
  "imageUrl": "string - Public URL of the generated image hosted on ImageKit",
  "status": "enum - IMAGE_GENERATED_SUCCESSFULLY | IMAGE_GENERATION_FAILED | PAYMENT_NOT_CONFIRMED"
}
```

**Example Response:**
```json
{
  "imageUrl": "https://ik.imagekit.io/djgu5mv9rw/fluxo-generated-images/a-red-apple-on-a-table-1704067200000.jpg",
  "status": "IMAGE_GENERATED_SUCCESSFULLY"
}
```

## Error Handling

- **Payment Not Confirmed**: Returns placeholder URL from placehold.co
- **OpenAI API Error**: Falls back to placeholder URL
- **ImageKit Upload Error**: Falls back to placeholder URL
- **Network Errors**: Graceful degradation with placeholders

## Development

### File Structure

```
fluxo-v2-image/
├── app/api/mcp/route.ts          # MCP server HTTP endpoint
├── mcp/
│   ├── server.ts                 # MCP server setup
│   └── tools/generateImage.ts    # Image generation tool
├── lib/
│   ├── imageService.ts           # OpenAI image generation
│   ├── imagekitService.ts        # ImageKit upload service
│   └── paymentVerificationClient.ts # Payment verification
└── test-*.js                    # Test scripts
```

### Key Dependencies

- `@modelcontextprotocol/sdk`: MCP protocol implementation
- `openai`: OpenAI API client for DALL-E
- `imagekit`: ImageKit SDK for image hosting
- `next`: Next.js framework
- `zod`: Schema validation

## Integration with Claude AI Desktop

To use this server with Claude AI Desktop, add it to your MCP configuration:

```json
{
  "mcpServers": {
    "fluxo-image": {
      "command": "node",
      "args": ["path/to/fluxo-v2-image/server.js"],
      "env": {
        "OPENAI_API_KEY": "your-key",
        "IMAGEKIT_PUBLIC_KEY": "your-key",
        "IMAGEKIT_PRIVATE_KEY": "your-key", 
        "IMAGEKIT_URL_ENDPOINT": "your-endpoint"
      }
    }
  }
}
```

## Related Projects

- **[Fluxo-V2-Payment](../fluxo-v2-payment)**: Payment processing MCP server
- **[ImageKit.io](https://imagekit.io/)**: Image hosting and optimization platform

## License

MIT License - see LICENSE file for details.
