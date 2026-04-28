/**
 * Snyder Logistics - Shipment Model
 * Mongoose schema for shipment tracking
 */

const mongoose = require('mongoose');
const { generateTrackingId } = require('../utils/trackingId');

// Sub-schema for sender/receiver
const contactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  address: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
}, { _id: false });

// Sub-schema for parcel dimensions
const dimensionsSchema = new mongoose.Schema({
  length: { type: Number, required: true, min: 0 },
  width: { type: Number, required: true, min: 0 },
  height: { type: Number, required: true, min: 0 },
}, { _id: false });

// Sub-schema for insurance
const insuranceSchema = new mongoose.Schema({
  covered: { type: Boolean, default: false },
  value: { type: Number, default: 0, min: 0 },
}, { _id: false });

// Sub-schema for parcel details
const parcelDetailsSchema = new mongoose.Schema({
  weight: { type: Number, required: true, min: 0 },
  dimensions: { type: dimensionsSchema, required: true },
  description: { type: String, trim: true },
  isFragile: { type: Boolean, default: false },
  insurance: { type: insuranceSchema, default: () => ({ covered: false, value: 0 }) },
}, { _id: false });

// Sub-schema for history entries
const historyEntrySchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now },
  location: { type: String, trim: true },
  message: { type: String, required: true },
}, { _id: false });

// Main Shipment Schema
const shipmentSchema = new mongoose.Schema({
  trackingId: {
    type: String,
    required: [true, 'Tracking ID is required'],
    unique: true,
    uppercase: true,
    trim: true,
  },
  sender: {
    type: contactSchema,
    required: true,
  },
  receiver: {
    type: contactSchema,
    required: true,
  },
  parcelDetails: {
    type: parcelDetailsSchema,
    required: true,
  },
  status: {
    type: String,
    enum: ['Pending', 'In Transit', 'Out for Delivery', 'Delivered', 'Cancelled'],
    default: 'Pending',
    uppercase: true,
  },
  history: {
    type: [historyEntrySchema],
    default: () => [{
      timestamp: new Date(),
      location: 'Snyder Logistics HQ',
      message: 'Shipment details received by Snyder Logistics.',
    }],
  },
  estimatedDelivery: {
    type: Date,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Index for efficient queries
shipmentSchema.index({ trackingId: 1 });
shipmentSchema.index({ 'sender.email': 1 });
shipmentSchema.index({ 'receiver.email': 1 });
shipmentSchema.index({ status: 1 });

// Pre-save middleware to generate tracking ID if not provided
shipmentSchema.pre('save', async function(next) {
  if (!this.trackingId) {
    // Ensure unique tracking ID
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 5;

    while (!isUnique && attempts < maxAttempts) {
      const newId = generateTrackingId();
      const existing = await this.constructor.findOne({ trackingId: newId });
      
      if (!existing) {
        this.trackingId = newId;
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      next(new Error('Failed to generate unique tracking ID'));
    }
  }
  next();
});

// Virtual for delivery status
shipmentSchema.virtual('isDelivered').get(function() {
  return this.status === 'Delivered';
});

// Method to add history entry
shipmentSchema.methods.addHistoryEntry = function(location, message) {
  this.history.push({
    timestamp: new Date(),
    location,
    message,
  });
  return this.save();
};

// Method to update status
shipmentSchema.methods.updateStatus = function(newStatus, location, message) {
  this.status = newStatus;
  return this.addHistoryEntry(location, message);
};

const Shipment = mongoose.model('Shipment', shipmentSchema);

module.exports = Shipment;