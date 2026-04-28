/**
 * Snyder Logistics - Main Server Entry Point
 * Express server for high-end shipping and logistics platform
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const shipmentRoutes = require('./routes/shipmentRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`📦 ${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Snyder Logistics API is running',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/shipments', shipmentRoutes);
app.use('/api/payments', paymentRoutes);

// Stripe webhook (must be before express.json middleware)
// Note: This route uses raw body for signature verification
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const paymentRouter = require('./routes/paymentRoutes');
  // Let the payment routes handle this
  res.status(200).json({ received: true });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.path,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// Start server
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Start listening
    app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚚  SNYDER LOGISTICS - API SERVER                       ║
║                                                           ║
║   Server running on: http://localhost:${PORT}               ║
║   Environment: ${process.env.NODE_ENV || 'development'}                      ║
║                                                           ║
║   Endpoints:                                              ║
║   • GET  /api/health         - Health check               ║
║   • POST /api/shipments      - Create shipment            ║
║   • GET  /api/shipments      - List shipments             ║
║   • GET  /api/shipments/:id  - Get shipment by tracking   ║
║   • PATCH /api/shipments/:id/status - Update status       ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err.message);
  // Close server & exit process
  // server.close(() => process.exit(1));
});

// Start the server
startServer();