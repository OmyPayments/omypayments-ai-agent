# Deployment Guide

This guide covers deploying the Fluxo-V3 AI Agent Payment Framework to production environments.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Configuration](#environment-configuration)
3. [Deployment Options](#deployment-options)
4. [Production Deployment](#production-deployment)
5. [Post-Deployment](#post-deployment)
6. [Monitoring Setup](#monitoring-setup)
7. [Backup and Recovery](#backup-and-recovery)
8. [Security Checklist](#security-checklist)

## Prerequisites

Before deploying to production, ensure you have:

- [ ] Production API keys for all services
- [ ] Domain name configured
- [ ] SSL certificates (auto-managed by Vercel)
- [ ] Production Convex project created
- [ ] GitHub repository access
- [ ] Monitoring service accounts

## Environment Configuration

### 1. Production Environment Variables

Create your production environment variables in your deployment platform:

```bash
# Core Configuration
NODE_ENV=production
NEXT_PUBLIC_APP_URL=https://your-domain.com

# OpenAI Configuration (Production)
OPENAI_API_KEY=sk-prod-xxxxxxxxxxxxx
OPENAI_ORG_ID=org-xxxxxxxxxxxxx

# ImageKit Configuration (Production)
IMAGEKIT_PUBLIC_KEY=public_xxxxxxxxxxxxx
IMAGEKIT_PRIVATE_KEY=private_xxxxxxxxxxxxx
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/production

# Omypayments Configuration (Production)
OMYPAYMENTS_API_KEY=prod_xxxxxxxxxxxxx
OMYPAYMENTS_API_URL=https://api.omypayments.com
OMYPAYMENTS_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx

# Convex Configuration (Production)
CONVEX_DEPLOYMENT=https://your-project.convex.cloud
NEXT_PUBLIC_CONVEX_URL=https://your-project.convex.cloud

# Security Configuration
API_RATE_LIMIT=100
API_RATE_WINDOW=60000
WEBHOOK_TIMEOUT=30000
JOB_PROCESSING_TIMEOUT=300000

# Monitoring (Optional)
SENTRY_DSN=https://xxxxx@sentry.io/xxxxx
DATADOG_API_KEY=xxxxxxxxxxxxx
```

### 2. Service Configuration

#### Omypayments Production Setup

1. Log in to [Omypayments Dashboard](https://dashboard.omypayments.com)
2. Switch to Production environment
3. Configure webhook URL: `https://your-domain.com/api/omypayments-webhook`
4. Set up allowed IPs (if required)
5. Configure payment methods and fees

#### ImageKit Production Setup

1. Create production ImageKit account
2. Configure upload settings:
   - Max file size: 10MB
   - Allowed formats: PNG, JPG, WEBP
   - Enable auto-optimization
3. Set up CDN purge rules
4. Configure backup storage

#### OpenAI Production Setup

1. Set up production organization
2. Configure usage limits:
   ```
   - DALL-E 3: $0.040 per image
   - Rate limit: 50 images/min
   - Monthly budget alerts
   ```
3. Enable usage tracking

## Deployment Options

### Option 1: Vercel (Recommended)

#### Step 1: Connect Repository

```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Link project
vercel link
```

#### Step 2: Configure Project

```bash
# Set up production deployment
vercel --prod

# Configure environment variables
vercel env add OPENAI_API_KEY production
vercel env add IMAGEKIT_PUBLIC_KEY production
# ... add all other env vars
```

#### Step 3: Deploy

```bash
# Deploy to production
vercel --prod

# Or use GitHub integration for auto-deploy
```

### Option 2: Custom VPS

#### Step 1: Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2
sudo npm install -g pm2

# Install nginx
sudo apt install nginx -y
```

#### Step 2: Application Setup

```bash
# Clone repository
git clone https://github.com/your-org/fluxo-v3.git
cd fluxo-v3

# Install dependencies
npm install

# Build application
npm run build

# Create PM2 ecosystem file
cat > ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'fluxo-v3',
    script: 'npm',
    args: 'start',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    instances: 2,
    exec_mode: 'cluster',
    autorestart: true,
    watch: false,
    max_memory_restart: '1G'
  }]
}
EOF

# Start application
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

#### Step 3: Nginx Configuration

```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/omypayments-webhook {
        proxy_pass http://localhost:3000/api/omypayments-webhook;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 30s;
    }
}
```

## Production Deployment

### 1. Convex Production Setup

```bash
# Deploy Convex functions to production
npx convex deploy --prod

# Run production migrations if needed
npx convex run migrations:runAll --prod
```

### 2. Database Initialization

```typescript
// Initialize required data
npx convex run setup:production --prod
```

### 3. MCP Server Deployment

For production MCP server:

```bash
# Build MCP server
npm run build:mcp

# Deploy as separate service or include in main deployment
```

### 4. Health Checks

Configure health check endpoints:

```typescript
// pages/api/health.ts
export default function handler(req, res) {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: checkDatabase(),
      payment: checkPaymentService(),
      imageGeneration: checkImageService()
    }
  });
}
```

## Post-Deployment

### 1. Verification Checklist

- [ ] Dashboard accessible at `/dashboard`
- [ ] MCP server responding to connections
- [ ] Payment webhooks receiving data
- [ ] Image generation functioning
- [ ] Database queries performing well
- [ ] Error tracking operational

### 2. DNS Configuration

```
Type  Name    Value                   TTL
A     @       your-server-ip          300
A     www     your-server-ip          300
CNAME mcp     your-domain.com         300
```

### 3. SSL Configuration

For Vercel:
- Automatic SSL provisioning
- Force HTTPS in project settings

For custom deployment:
```bash
# Install Certbot
sudo snap install --classic certbot

# Obtain certificate
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Auto-renewal
sudo certbot renew --dry-run
```

## Monitoring Setup

### 1. Application Monitoring

```javascript
// Install monitoring
npm install @sentry/nextjs

// Configure Sentry
const { withSentryConfig } = require('@sentry/nextjs');

module.exports = withSentryConfig(
  nextConfig,
  {
    silent: true,
    org: "your-org",
    project: "fluxo-v3",
  },
  {
    widenClientFileUpload: true,
    transpileClientSDK: true,
    tunnelRoute: "/monitoring",
  }
);
```

### 2. Uptime Monitoring

Configure external monitoring:

```yaml
# uptime-kuma configuration
monitors:
  - name: "Fluxo Dashboard"
    url: "https://your-domain.com/dashboard"
    interval: 60
    
  - name: "API Health"
    url: "https://your-domain.com/api/health"
    interval: 30
    
  - name: "MCP Server"
    type: "tcp"
    hostname: "your-domain.com"
    port: 3001
    interval: 60
```

### 3. Log Aggregation

```bash
# Configure log shipping
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 100M
pm2 set pm2-logrotate:retain 7
pm2 set pm2-logrotate:compress true

# Ship to logging service
# Configure based on your logging provider
```

## Backup and Recovery

### 1. Database Backups

Convex handles backups automatically, but implement additional measures:

```typescript
// Daily export job
const exportData = internalMutation({
  handler: async (ctx) => {
    const data = {
      payments: await ctx.db.query("payments").collect(),
      jobs: await ctx.db.query("imageGenerationJobs").collect(),
      timestamp: new Date().toISOString()
    };
    
    // Store in external backup service
    await uploadToS3(data);
  }
});
```

### 2. Configuration Backups

```bash
# Backup script
#!/bin/bash
DATE=$(date +%Y%m%d)
BACKUP_DIR="/backups/fluxo-v3"

# Backup environment
cp .env.production $BACKUP_DIR/env-$DATE

# Backup nginx config
cp /etc/nginx/sites-available/fluxo-v3 $BACKUP_DIR/nginx-$DATE

# Backup PM2 config
pm2 save
cp ~/.pm2/dump.pm2 $BACKUP_DIR/pm2-$DATE
```

### 3. Disaster Recovery Plan

1. **RTO Target**: 30 minutes
2. **RPO Target**: 1 hour
3. **Recovery Steps**:
   - Deploy from latest commit
   - Restore environment variables
   - Restore Convex data
   - Verify service functionality

## Security Checklist

### Pre-Deployment

- [ ] All secrets in environment variables
- [ ] No hardcoded API keys
- [ ] Dependencies updated
- [ ] Security headers configured
- [ ] Rate limiting enabled
- [ ] Input validation active

### Network Security

```nginx
# Security headers
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';" always;

# Rate limiting
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req zone=api burst=20 nodelay;
```

### Application Security

```typescript
// middleware/security.ts
export const securityHeaders = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};
```

### Monitoring Security

- [ ] Failed webhook attempts logged
- [ ] Unusual API usage patterns detected
- [ ] Error rates monitored
- [ ] Resource usage tracked
- [ ] Security alerts configured

## Rollback Procedure

In case of deployment issues:

```bash
# Vercel rollback
vercel rollback

# Custom deployment rollback
pm2 stop all
git checkout previous-version
npm install
npm run build
pm2 restart all

# Database rollback (if needed)
npx convex run migrations:rollback --prod
```

## Performance Optimization

### 1. Enable Caching

```javascript
// next.config.js
module.exports = {
  headers: async () => [
    {
      source: '/api/dashboard/live-data',
      headers: [
        {
          key: 'Cache-Control',
          value: 'private, max-age=10',
        },
      ],
    },
  ],
};
```

### 2. CDN Configuration

- Enable Vercel Edge Network
- Configure image optimization
- Set appropriate cache headers

### 3. Database Optimization

- Monitor slow queries
- Add indexes as needed
- Optimize data fetching patterns

## Conclusion

Following this deployment guide ensures a secure, scalable, and maintainable production deployment of Fluxo-V3. Regular monitoring and maintenance are essential for optimal performance.