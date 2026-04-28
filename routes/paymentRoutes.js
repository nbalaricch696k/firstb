/**
 * Snyder Logistics - Payment Routes
 * Stripe payment integration for shipping payments
 */

const express = require('express');
const router = express.Router();
const Stripe = require('stripe');
const { calculateShippingRate } = require('../utils/pricingEngine');
const Shipment = require('../models/Shipment');

// Initialize Stripe (use test key for development)
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_your_key_here');

/**
 * POST /api/payments/initialize
 * Initialize payment for a shipment
 */
router.post('/initialize', async (req, res) => {
  try {
    const { parcelDetails, sender, receiver } = req.body;

    // Validate required fields
    if (!parcelDetails) {
      return res.status(400).json({
        success: false,
        error: 'Parcel details are required',
      });
    }

    // Calculate shipping rate
    const pricing = calculateShippingRate(parcelDetails);

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Snyder Logistics - Shipping',
              description: `Shipment from ${sender?.name || 'Sender'} to ${receiver?.name || 'Receiver'}`,
              metadata: {
                service: 'shipping',
              },
            },
            unit_amount: Math.round(pricing.total * 100), // Stripe uses cents
          },
          quantity: 1,
        },
        // Add insurance line item if applicable
        ...(pricing.insuranceValue > 0 ? [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Cargo Insurance',
              description: `Insurance coverage: $${pricing.insuranceValue}`,
            },
            unit_amount: Math.round(pricing.breakdown.insurance.amount * 100),
          },
          quantity: 1,
        }] : []),
        // Add fragile handling if applicable
        ...(pricing.isFragile ? [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Fragile Handling - Priority Care',
              description: 'Special handling for fragile items',
            },
            unit_amount: Math.round(pricing.breakdown.fragile.amount * 100),
          },
          quantity: 1,
        }] : []),
      ],
      mode: 'payment',
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/?payment=cancelled`,
      metadata: {
        senderEmail: sender?.email || '',
        receiverEmail: receiver?.email || '',
        weight: parcelDetails.weight || 0,
      },
    });

    res.status(200).json({
      success: true,
      data: {
        sessionId: session.id,
        sessionUrl: session.url,
        pricing,
      },
    });

  } catch (error) {
    console.error('❌ Payment initialization error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initialize payment',
      details: error.message,
    });
  }
});

/**
 * POST /api/payments/webhook
 * Handle Stripe webhook for payment confirmation
 */
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    // Verify webhook signature
    if (endpointSecret) {
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } else {
      // For development without webhook secret
      event = req.body;
    }
  } catch (err) {
    console.error('❌ Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    
    try {
      // Extract metadata
      const { senderEmail, receiverEmail, weight } = session.metadata;
      
      // Create pending shipment after successful payment
      const { generateTrackingId } = require('../utils/trackingId');
      const trackingId = generateTrackingId();

      // Note: In production, you'd store the session ID and create the shipment
      // This is a simplified version - in real app, you'd create the shipment here
      console.log(`
💳 PAYMENT CONFIRMED
   → Session ID: ${session.id}
   → Amount: $${session.amount_total / 100}
   → Customer: ${session.customer_email}
   → Tracking ID: ${trackingId}
      `);

      res.status(200).json({ received: true });
    } catch (error) {
      console.error('❌ Error processing payment webhook:', error);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  } else {
    console.log(`📋 Unhandled event type: ${event.type}`);
  }

  res.status(200).json({ received: true });
});

/**
 * GET /api/payments/verify/:sessionId
 * Verify payment status
 */
router.get('/verify/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    res.status(200).json({
      success: true,
      data: {
        status: session.payment_status,
        customerEmail: session.customer_email,
        amount: session.amount_total / 100,
        currency: session.currency,
      },
    });

  } catch (error) {
    console.error('❌ Payment verification error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to verify payment',
      details: error.message,
    });
  }
});

module.exports = router;