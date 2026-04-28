/**
 * Snyder Logistics - Invoice Generator
 * Generates professional Commercial Invoices (extends label generator)
 */

const PDFDocument = require('pdfkit');
const { calculateShippingRate } = require('./pricingEngine');

/**
 * Generate a commercial invoice PDF for a shipment
 * @param {object} shipment - Shipment data from database
 * @returns {Promise<Buffer>} - PDF buffer
 */
const generateInvoice = async (shipment) => {
  return new Promise((resolve, reject) => {
    try {
      // Create PDF document (A4 size)
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 50, bottom: 50, left: 50, right: 50 },
        info: {
          Title: `Commercial Invoice - ${shipment.trackingId}`,
          Author: 'Snyder Logistics',
          Subject: 'Commercial Invoice',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Calculate pricing
      const pricing = calculateShippingRate(shipment.parcelDetails);

      // ========== HEADER ==========
      doc
        .fillColor('#000000')
        .fontSize(24)
        .font('Helvetica-Bold')
        .text('COMMERCIAL INVOICE', 50, 50);

      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#666666')
        .text('Snyder Logistics', 50, 85)
        .text('123 Logistics Way', 50, 100)
        .text('New York, NY 10001', 50, 115)
        .text('Phone: +1 (555) 123-4567', 50, 130);

      // Invoice details on right
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .text(`Invoice #: INV-${shipment.trackingId}`, 350, 50)
        .font('Helvetica')
        .text(`Date: ${new Date().toLocaleDateString()}`, 350, 65)
        .text(`Due Date: ${new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString()}`, 350, 80);

      // Horizontal line
      doc
        .strokeColor('#000000')
        .lineWidth(1)
        .moveTo(50, 150)
        .lineTo(560, 150)
        .stroke();

      // ========== BILL TO / SHIP TO ==========
      const billY = 170;

      // Bill To
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#666666').text('BILL TO:', 50, billY);
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#000000').text(shipment.sender?.name || '', 50, billY + 20);
      doc.font('Helvetica').text(shipment.sender?.address || '', 50, billY + 40);
      doc.text(`${shipment.sender?.city || ''}, ${shipment.sender?.state || ''} ${shipment.sender?.zip || ''}`, 50, billY + 55);
      doc.text(shipment.sender?.email || '', 50, billY + 70);
      doc.text(shipment.sender?.phone || '', 50, billY + 85);

      // Ship To
      doc.font('Helvetica-Bold').fillColor('#666666').text('SHIP TO:', 300, billY);
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#000000').text(shipment.receiver?.name || '', 300, billY + 20);
      doc.font('Helvetica').text(shipment.receiver?.address || '', 300, billY + 40);
      doc.text(`${shipment.receiver?.city || ''}, ${shipment.receiver?.state || ''} ${shipment.receiver?.zip || ''}`, 300, billY + 55);
      doc.text(shipment.receiver?.email || '', 300, billY + 70);
      doc.text(shipment.receiver?.phone || '', 300, billY + 85);

      // ========== SHIPMENT DETAILS ==========
      const detailsY = 290;
      
      doc
        .strokeColor('#CCCCCC')
        .lineWidth(0.5)
        .moveTo(50, detailsY)
        .lineTo(560, detailsY)
        .stroke();

      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#666666')
        .text('SHIPMENT DETAILS', 50, detailsY + 15);

      // Table header
      const tableY = detailsY + 40;
      doc
        .fontSize(9)
        .font('Helvetica-Bold')
        .fillColor('#000000');
      
      doc.text('Description', 50, tableY);
      doc.text('Quantity', 250, tableY);
      doc.text('Unit Price', 350, tableY);
      doc.text('Amount', 480, tableY);

      // Table rows
      doc.font('Helvetica').fontSize(9);
      
      const row1Y = tableY + 25;
      doc.text('Standard Shipping', 50, row1Y);
      doc.text('1', 250, row1Y);
      doc.text(`$${pricing.breakdown.base.amount.toFixed(2)}`, 350, row1Y);
      doc.text(`$${pricing.breakdown.base.amount.toFixed(2)}`, 480, row1Y);

      const row2Y = row1Y + 20;
      doc.text(`Weight Charge (${pricing.weight} kg)`, 50, row2Y);
      doc.text('1', 250, row2Y);
      doc.text(`$${pricing.breakdown.weight.amount.toFixed(2)}`, 350, row2Y);
      doc.text(`$${pricing.breakdown.weight.amount.toFixed(2)}`, 480, row2Y);

      if (pricing.isFragile) {
        const row3Y = row2Y + 20;
        doc.text('Fragile Handling - Priority Care', 50, row3Y);
        doc.text('1', 250, row3Y);
        doc.text(`$${pricing.breakdown.fragile.amount.toFixed(2)}`, 350, row3Y);
        doc.text(`$${pricing.breakdown.fragile.amount.toFixed(2)}`, 480, row3Y);
      }

      if (pricing.insuranceValue > 0) {
        const row4Y = row2Y + (pricing.isFragile ? 20 : 0);
        doc.text(`Insurance Coverage ($${pricing.insuranceValue})`, 50, row4Y);
        doc.text('1', 250, row4Y);
        doc.text(`$${pricing.breakdown.insurance.amount.toFixed(2)}`, 350, row4Y);
        doc.text(`$${pricing.breakdown.insurance.amount.toFixed(2)}`, 480, row4Y);
      }

      // Subtotal line
      const subtotalY = tableY + 100;
      doc
        .strokeColor('#CCCCCC')
        .lineWidth(0.5)
        .moveTo(350, subtotalY)
        .lineTo(560, subtotalY)
        .stroke();

      doc.font('Helvetica').text('Subtotal:', 350, subtotalY + 15);
      doc.text(`$${pricing.subtotal.toFixed(2)}`, 480, subtotalY + 15);

      doc.text('Tax (8%):', 350, subtotalY + 35);
      doc.text(`$${pricing.tax.toFixed(2)}`, 480, subtotalY + 35);

      // Total line
      doc
        .strokeColor('#000000')
        .lineWidth(1)
        .moveTo(350, subtotalY + 55)
        .lineTo(560, subtotalY + 55)
        .stroke();

      doc.font('Helvetica-Bold').fontSize(12);
      doc.text('TOTAL:', 350, subtotalY + 70);
      doc.text(`$${pricing.total.toFixed(2)}`, 480, subtotalY + 70);

      // ========== PAYMENT TERMS ==========
      const termsY = 550;
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#666666').text('PAYMENT TERMS', 50, termsY);
      doc.font('Helvetica').fontSize(9).fillColor('#000000');
      doc.text('Payment is due within 7 days of invoice date.', 50, termsY + 20);
      doc.text('Accepted payment methods: Credit Card, Bank Transfer, PayPal', 50, termsY + 35);

      // ========== FOOTER ==========
      doc
        .fontSize(8)
        .fillColor('#999999')
        .text('This is a computer-generated invoice. No signature required.', 50, 700)
        .text(`Snyder Logistics - www.snyderlogistics.com`, 50, 715);

      // Finalize
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

module.exports = { generateInvoice };