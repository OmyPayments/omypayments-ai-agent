import { NextRequest, NextResponse } from 'next/server';
import { workflowTracker } from '../../../lib/workflowTracker';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const invoiceId = searchParams.get('id');
  const amount = searchParams.get('amount');
  const product = searchParams.get('product') || 'Service';

  if (!invoiceId || !amount) {
    return NextResponse.json({ error: 'Missing invoice ID or amount' }, { status: 400 });
  }

  const amountDollars = (parseInt(amount) / 100).toFixed(2);

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Payment - Fluxo</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            max-width: 500px;
            margin: 50px auto;
            padding: 20px;
            background: #f5f5f5;
        }
        .payment-card {
            background: white;
            border-radius: 12px;
            padding: 30px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            text-align: center;
        }
        .test-badge {
            background: #ff6b35;
            color: white;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
            margin-bottom: 20px;
            display: inline-block;
        }
        .amount {
            font-size: 32px;
            font-weight: bold;
            color: #2c3e50;
            margin: 20px 0;
        }
        .product-title {
            color: #7f8c8d;
            margin-bottom: 30px;
        }
        .pay-button {
            background: #27ae60;
            color: white;
            border: none;
            padding: 15px 30px;
            border-radius: 8px;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            width: 100%;
            transition: background 0.3s;
        }
        .pay-button:hover {
            background: #229954;
        }
        .pay-button:disabled {
            background: #95a5a6;
            cursor: not-allowed;
        }
        .success-message {
            color: #27ae60;
            margin-top: 20px;
            font-weight: bold;
            display: none;
        }
        .info {
            background: #ecf0f1;
            padding: 15px;
            border-radius: 8px;
            margin-top: 20px;
            font-size: 14px;
            color: #2c3e50;
        }
    </style>
</head>
<body>
    <div class="payment-card">
        <div class="test-badge">🧪 TEST MODE</div>
        <h2>Test Payment</h2>
        <div class="amount">$${amountDollars}</div>
        <div class="product-title">${product}</div>
        
        <button id="payButton" class="pay-button" onclick="processPayment()">
            💳 Complete Test Payment
        </button>
        
        <div id="successMessage" class="success-message">
            ✅ Payment completed! You can now return to Claude.
        </div>
        
        <div class="info">
            <strong>Test Mode:</strong> This is a simulated payment. No real money will be charged.
            Click the button above to simulate a successful payment.
        </div>
    </div>

    <script>
        async function processPayment() {
            const button = document.getElementById('payButton');
            const successMessage = document.getElementById('successMessage');
            
            button.disabled = true;
            button.textContent = '⏳ Processing...';
            
            try {
                // Simulate payment by triggering webhook
                const response = await fetch('/api/omypayments-webhook', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        id: '${invoiceId}',
                        status: 'finished',
                        extraData: 'test_payment_simulation'
                    })
                });
                
                if (response.ok) {
                    button.textContent = '✅ Payment Completed';
                    button.style.background = '#27ae60';
                    successMessage.style.display = 'block';
                    
                    // Optional: Auto-close after delay
                    setTimeout(() => {
                        window.close();
                    }, 3000);
                } else {
                    throw new Error('Payment processing failed');
                }
            } catch (error) {
                button.disabled = false;
                button.textContent = '❌ Try Again';
                button.style.background = '#e74c3c';
                alert('Payment failed: ' + error.message);
            }
        }
    </script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Handle demo workflow creation
    if (body.action === 'create_demo') {
      workflowTracker.createDemoWorkflow();
      return NextResponse.json({
        success: true,
        message: 'Demo fluxo-image workflow created',
        action: 'demo_created'
      });
    }
    
    // Handle demo payment confirmation
    if (body.action === 'confirm_demo_payment') {
      workflowTracker.confirmDemoPayment();
      return NextResponse.json({
        success: true,
        message: 'Demo payment confirmed and workflow proceeding',
        action: 'payment_confirmed'
      });
    }
    
    // Handle stable demo workflows creation
    if (body.action === 'create_stable_demos') {
      workflowTracker.createMultipleDemoWorkflows();
      return NextResponse.json({
        success: true,
        message: 'Stable demo workflows created for better UX testing',
        action: 'stable_demos_created'
      });
    }

    // Handle regular payment creation (existing logic)
    const { serviceReferenceId, amountCents, description } = body;
    
    if (!serviceReferenceId || !amountCents || !description) {
      return NextResponse.json(
        { error: 'Missing required fields: serviceReferenceId, amountCents, description' },
        { status: 400 }
      );
    }

    // Start workflow tracking
    const demoConnectionId = 'test_connection_001';
    workflowTracker.startWorkflow(serviceReferenceId, demoConnectionId, amountCents, description);

    // Mock payment link response
    const paymentLink = `https://demo-payment.omypayments.com/pay/${serviceReferenceId}`;
    workflowTracker.updateWorkflowPaymentLink(serviceReferenceId, paymentLink, `omy_${serviceReferenceId}`);

    return NextResponse.json({
      success: true,
      paymentLink,
      serviceReferenceId,
      amountCents,
      description
    });

  } catch (error) {
    console.error('Test payment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

 