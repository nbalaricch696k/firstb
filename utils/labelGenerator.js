/**
 * Snyder Logistics - Label Generator
 * Generates 4x6 inch shipping labels with PDFKit
 */

const PDFDocument = require('pdfkit');
const bwipjs = require('bwip-js');

/**
 * Generate a shipping label PDF for a shipment
 * @param {object} shipment - Shipment data from database
 * @returns {Promise<Buffer>} - PDF buffer
 */
const generateLabel = async (shipment) => {
  return new Promise((resolve, reject) => {
    try {
      // Create PDF document (4x6 inches = 288x432 points at 72 DPI)
      const doc = new PDFDocument({
        size: [288, 432],
        margins: { top: 10, bottom: 10, left: 10, right: 10 },
        info: {
          Title: `Snyder Logistics - ${shipment.trackingId}`,
          Author: 'Snyder Logistics',
          Subject: 'Shipping Label',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // ========== HEADER ==========
      doc
        .fillColor('#000000')
        .fontSize(18)
        .font('Helvetica-Bold')
        .text('SNYDER LOGISTICS', 10, 15);

      doc
        .fontSize(8)
        .font('Helvetica')
        .text('PREMIUM SHIPPING', 10, 35);

      // Horizontal line
      doc
        .strokeColor('#000000')
        .lineWidth(2)
        .moveTo(10, 50)
        .lineTo(278, 50)
        .stroke();

      // ========== BARCODE ==========
      try {
        const barcodeData = bwipjs.toBuffer({
          bcid: 'code128',
          text: shipment.trackingId,
          scale: 3,
          height: 10,
          includetext: true,
          textxalign: 'center',
        });
        
        doc.image(barcodeData, 69, 58, { width: 150 });
      } catch (barcodeErr) {
        // Fallback: just show tracking ID as text
        doc
          .fontSize(14)
          .font('Courier-Bold')
          .text(shipment.trackingId, 10, 70, { align: 'center' });
      }

      // ========== TRACKING ID ==========
      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(shipment.trackingId, 10, 100, { align: 'center' });

      // ========== FROM (SENDER) ==========
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#666666')
        .text('FROM:', 10, 125);

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#000000')
        .text(shipment.sender?.name || '', 10, 140);

      doc
        .fontSize(10)
        .font('Helvetica')
        .text(shipment.sender?.address || '', 10, 155);

      doc.text(`${shipment.sender?.city || ''}, ${shipment.sender?.state || ''} ${shipment.sender?.zip || ''}`, 10, 170);

      doc.font('Helvetica').text(shipment.sender?.phone || '', 10, 185);

      // ========== TO (RECEIVER) ==========
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .fillColor('#666666')
        .text('TO:', 10, 215);

      doc
        .fontSize(14)
        .font('Helvetica-Bold')
        .fillColor('#000000')
        .text(shipment.receiver?.name || '', 10, 230);

      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(shipment.receiver?.address || '', 10, 250);

      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(`${shipment.receiver?.city || ''}, ${shipment.receiver?.state || ''} ${shipment.receiver?.zip || ''}`, 10, 270);

      doc.font('Helvetica-Bold').text(shipment.receiver?.phone || '', 10, 290);

      // ========== SERVICE INDICATORS ==========
      let indicatorY = 310;

      // FRAGILE warning
      if (shipment.parcelDetails?.isFragile) {
        doc
          .fillColor('#FF6B00')
          .rect(10, indicatorY, 268, 30)
          .fill();

        doc
          .fontSize(16)
          .font('Helvetica-Bold')
          .fillColor('#FFFFFF')
          .text('⚠ FRAGILE - HANDLE WITH CARE', 10, indicatorY + 7, {
            align: 'center',
            width: 268,
          });

        indicatorY += 35;
      }

      // INSURED badge
      if (shipment.parcelDetails?.insurance?.covered) {
        doc
          .fillColor('#22C55E')
          .rect(10, indicatorY, 268, 25)
          .fill();

        doc
          .fontSize(12)
          .font('Helvetica-Bold')
          .fillColor('#FFFFFF')
          .text(`🛡 INSURED - $${shipment.parcelDetails.insurance.value.toFixed(2)}`, 10, indicatorY + 6, {
            align: 'center',
            width: 268,
          });

        indicatorY += 30;
      }

      // ========== PARCEL DETAILS ==========
      const detailsY = indicatorY + 15;
      
      doc
        .fontSize(9)
        .font('Helvetica-Bold')
        .fillColor('#666666')
        .text('PARCEL DETAILS:', 10, detailsY);

      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#000000');

      const weight = shipment.parcelDetails?.weight || 0;
      const dims = shipment.parcelDetails?.dimensions || {};
      const desc = shipment.parcelDetails?.description || 'N/A';

      doc.text(`Weight: ${weight} kg | Dimensions: ${dims.length || 0} x ${dims.width || 0} x ${dims.height || 0} cm`, 10, detailsY + 15);
      doc.text(`Description: ${desc}`, 10, detailsY + 30);

      // ========== FOOTER ==========
      doc
        .strokeColor('#CCCCCC')
        .lineWidth(1)
        .moveTo(10, 400)
        .lineTo(278, 400)
        .stroke();

      doc
        .fontSize(7)
        .fillColor('#999999')
        .text('Generated by Snyder Logistics | www.snyderlogistics.com', 10, 410, { align: 'center' });

      // Finalize
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

module.exports = { generateLabel };