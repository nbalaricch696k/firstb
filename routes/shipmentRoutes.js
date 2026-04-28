/**
 * Snyder Logistics - Shipment Routes
 * API endpoints for shipment management
 */

const express = require('express');
const router = express.Router();
const Shipment = require('../models/Shipment');
const { generateTrackingId } = require('../utils/trackingId');
const { generateLabel } = require('../utils/labelGenerator');
const { generateInvoice } = require('../utils/invoiceGenerator');
const { sendStatusUpdateEmail } = require('../utils/emailService');
const { calculateShippingRate } = require('../utils/pricingEngine');

/**
 * POST /api/shipments
 * Create a new shipment with auto-generated tracking ID
 */
router.post('/', async (req, res) => {
  try {
    const {
      sender,
      receiver,
      parcelDetails,
      estimatedDelivery,
    } = req.body;

    // Validate required fields
    if (!sender || !receiver || !parcelDetails) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: sender, receiver, parcelDetails',
      });
    }

    // Generate unique tracking ID
    const trackingId = generateTrackingId();

    // Create shipment with initial history
    const shipment = new Shipment({
      trackingId,
      sender: {
        name: sender.name,
        email: sender.email,
        address: sender.address,
        phone: sender.phone,
      },
      receiver: {
        name: receiver.name,
        email: receiver.email,
        address: receiver.address,
        phone: receiver.phone,
      },
      parcelDetails: {
        weight: parcelDetails.weight,
        dimensions: {
          length: parcelDetails.dimensions?.length,
          width: parcelDetails.dimensions?.width,
          height: parcelDetails.dimensions?.height,
        },
        description: parcelDetails.description,
        isFragile: parcelDetails.isFragile || false,
        insurance: {
          covered: parcelDetails.insurance?.covered || false,
          value: parcelDetails.insurance?.value || 0,
        },
      },
      status: 'Pending', // Initial status
      estimatedDelivery,
    });

    // Save shipment
    const savedShipment = await shipment.save();

    res.status(201).json({
      success: true,
      message: 'Shipment created successfully',
      data: savedShipment,
    });

  } catch (error) {
    console.error('❌ Error creating shipment:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: messages,
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to create shipment',
      details: error.message,
    });
  }
});

/**
 * GET /api/shipments
 * Retrieve all shipments (with pagination)
 */
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const shipments = await Shipment.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Shipment.countDocuments();

    res.status(200).json({
      success: true,
      data: shipments,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit,
      },
    });

  } catch (error) {
    console.error('❌ Error fetching shipments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch shipments',
      details: error.message,
    });
  }
});

/**
 * GET /api/shipments/:trackingId
 * Retrieve shipment by tracking ID
 */
router.get('/:trackingId', async (req, res) => {
  try {
    const { trackingId } = req.params;
    
    const shipment = await Shipment.findOne({ 
      trackingId: trackingId.toUpperCase() 
    });

    if (!shipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
        trackingId,
      });
    }

    res.status(200).json({
      success: true,
      data: shipment,
    });

  } catch (error) {
    console.error('❌ Error fetching shipment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch shipment',
      details: error.message,
    });
  }
});

/**
 * PATCH /api/shipments/:trackingId/status
 * Update shipment status
 */
router.patch('/:trackingId/status', async (req, res) => {
  try {
    const { trackingId } = req.params;
    const { status, location, message } = req.body;

    const validStatuses = ['Pending', 'In Transit', 'Out for Delivery', 'Delivered', 'Cancelled'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid status value',
        validStatuses,
      });
    }

    const shipment = await Shipment.findOne({ 
      trackingId: trackingId.toUpperCase() 
    });

    if (!shipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
        trackingId,
      });
    }

    // Add history entry and update status
    shipment.status = status;
    if (location && message) {
      shipment.history.push({
        timestamp: new Date(),
        location,
        message,
      });
    }

    await shipment.save();

    // Send email notification asynchronously (non-blocking)
    // Fire and forget - don't await or block the response
    sendStatusUpdateEmail(shipment, status, location).catch(err => {
      console.error('📧 Email notification error:', err.message);
    });

    res.status(200).json({
      success: true,
      message: 'Shipment status updated',
      data: shipment,
    });

  } catch (error) {
    console.error('❌ Error updating shipment status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update shipment status',
      details: error.message,
    });
  }
});

/**
 * GET /api/shipments/label/:trackingId
 * Generate and download shipping label PDF
 */
router.get('/label/:trackingId', async (req, res) => {
  try {
    const { trackingId } = req.params;

    // Find shipment
    const shipment = await Shipment.findOne({
      trackingId: trackingId.toUpperCase(),
    });

    if (!shipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
        trackingId,
      });
    }

    // Generate PDF label
    const pdfBuffer = await generateLabel(shipment);

    // Set response headers for PDF download
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="snyder-label-${trackingId}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    // Send the PDF
    res.send(pdfBuffer);

  } catch (error) {
    console.error('❌ Error generating label:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate shipping label',
      details: error.message,
    });
  }
});

module.exports = router;

/**
 * GET /api/shipments/invoice/:trackingId
 * Generate and download commercial invoice PDF
 */
router.get('/invoice/:trackingId', async (req, res) => {
  try {
    const { trackingId } = req.params;

    // Find shipment
    const shipment = await Shipment.findOne({
      trackingId: trackingId.toUpperCase(),
    });

    if (!shipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
        trackingId,
      });
    }

    // Generate invoice PDF
    const pdfBuffer = await generateInvoice(shipment);

    // Set response headers for PDF download
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="snyder-invoice-${trackingId}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    // Send the PDF
    res.send(pdfBuffer);

  } catch (error) {
    console.error('❌ Error generating invoice:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate invoice',
      details: error.message,
    });
  }
});

/**
 * POST /api/shipments/estimate
 * Calculate shipping rate without creating shipment
 */
router.post('/estimate', async (req, res) => {
  try {
    const { parcelDetails } = req.body;

    if (!parcelDetails) {
      return res.status(400).json({
        success: false,
        error: 'Parcel details are required',
      });
    }

    // Calculate pricing
    const pricing = calculateShippingRate(parcelDetails);

    res.status(200).json({
      success: true,
      data: pricing,
    });

  } catch (error) {
    console.error('❌ Error calculating estimate:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate estimate',
      details: error.message,
    });
  }
});