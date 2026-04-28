/**
 * Snyder Logistics - Email Service
 * Handles automated email notifications for shipment status changes
 */

const nodemailer = require('nodemailer');

// Email configuration (configure with your SMTP provider)
// For development, you can use Gmail, SendGrid, Mailgun, etc.
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER || 'your-email@gmail.com',
      pass: process.env.SMTP_PASS || 'your-app-password',
    },
  });
};

/**
 * Send status update email to sender and receiver
 * @param {object} shipment - Shipment data
 * @param {string} newStatus - New shipment status
 * @param {string} location - Current location from history
 */
const sendStatusUpdateEmail = async (shipment, newStatus, location) => {
  // Get the latest history entry for location
  const latestEntry = shipment.history?.[shipment.history.length - 1];
  const currentLocation = location || latestEntry?.location || 'Snyder Logistics Facility';
  
  // Determine if fragile handling note is needed
  const isFragile = shipment.parcelDetails?.isFragile;
  const trackingUrl = process.env.FRONTEND_URL 
    ? `${process.env.FRONTEND_URL}?track=${shipment.trackingId}`
    : `http://localhost:5173?track=${shipment.trackingId}`;

  // Email recipients
  const recipients = [
    shipment.sender?.email,
    shipment.receiver?.email,
  ].filter(Boolean);

  if (recipients.length === 0) {
    console.log('📧 No valid email addresses found for shipment:', shipment.trackingId);
    return;
  }

  // HTML Email Template (Dark-themed, tech-heavy)
  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Snyder Logistics Update</title>
</head>
<body style="margin: 0; padding: 0; background-color: #121212; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #121212;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <!-- Main Container -->
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #1E1E1E; border-radius: 12px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #00D4FF 0%, #0099CC 100%); padding: 30px; text-align: center;">
              <h1 style="margin: 0; color: #121212; font-size: 28px; font-weight: bold; letter-spacing: 2px;">
                SNYDER LOGISTICS
              </h1>
              <p style="margin: 5px 0 0 0; color: #121212; font-size: 14px; opacity: 0.8;">
                PREMIUM SHIPPING SOLUTIONS
              </p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <!-- Status Badge -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding-bottom: 30px;">
                    <span style="display: inline-block; background-color: ${getStatusColor(newStatus)}; color: #121212; padding: 12px 30px; border-radius: 30px; font-size: 16px; font-weight: bold;">
                      ${getStatusEmoji(newStatus)} ${newStatus.toUpperCase()}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Tracking Info -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #252525; border-radius: 8px; padding: 25px;">
                <tr>
                  <td>
                    <p style="margin: 0; color: #888888; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">
                      Shipment Tracking ID
                    </p>
                    <p style="margin: 8px 0 20px 0; color: #00D4FF; font-size: 24px; font-family: 'Courier New', monospace; font-weight: bold;">
                      ${shipment.trackingId}
                    </p>

                    <p style="margin: 0; color: #888888; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">
                      Current Location
                    </p>
                    <p style="margin: 8px 0 0 0; color: #ffffff; font-size: 16px;">
                      📍 ${currentLocation}
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Shipment Details -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 25px;">
                <tr>
                  <td width="50%" valign="top" style="padding-right: 10px;">
                    <p style="margin: 0 0 8px 0; color: #888888; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">
                      Sender
                    </p>
                    <p style="margin: 0; color: #ffffff; font-size: 14px; font-weight: 600;">
                      ${shipment.sender?.name || 'N/A'}
                    </p>
                    <p style="margin: 0; color: #aaaaaa; font-size: 13px;">
                      ${shipment.sender?.address || ''}
                    </p>
                  </td>
                  <td width="50%" valign="top" style="padding-left: 10px;">
                    <p style="margin: 0 0 8px 0; color: #888888; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">
                      Receiver
                    </p>
                    <p style="margin: 0; color: #ffffff; font-size: 14px; font-weight: 600;">
                      ${shipment.receiver?.name || 'N/A'}
                    </p>
                    <p style="margin: 0; color: #aaaaaa; font-size: 13px;">
                      ${shipment.receiver?.address || ''}
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Track Live Button -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 35px;">
                <tr>
                  <td align="center">
                    <a href="${trackingUrl}" style="display: inline-block; background-color: #00D4FF; color: #121212; padding: 16px 40px; border-radius: 8px; font-size: 16px; font-weight: bold; text-decoration: none; letter-spacing: 1px;">
                      🚚 TRACK LIVE
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Fragile Notice -->
              ${isFragile ? `
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 30px;">
                <tr>
                  <td align="center" style="background-color: #FF6B0020; border: 1px solid #FF6B00; border-radius: 8px; padding: 15px;">
                    <p style="margin: 0; color: #FF6B00; font-size: 13px;">
                      ⚠️ <strong>FRAGILE ITEM</strong> — Handled with Snyder Priority Care
                    </p>
                  </td>
                </tr>
              </table>
              ` : ''}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0A0A0A; padding: 25px 30px; text-align: center; border-top: 1px solid #333333;">
              <p style="margin: 0; color: #666666; font-size: 12px;">
                © 2026 Snyder Logistics. All rights reserved.
              </p>
              <p style="margin: 8px 0 0 0; color: #444444; font-size: 11px;">
                This is an automated notification. Please do not reply to this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  // Plain text version
  const textContent = `
SNYDER LOGISTICS - Shipment Update
===================================

Status: ${newStatus}
Tracking ID: ${shipment.trackingId}
Location: ${currentLocation}

Sender: ${shipment.sender?.name}
Receiver: ${shipment.receiver?.name}

${isFragile ? '\n⚠️ FRAGILE ITEM - Handled with Snyder Priority Care\n' : ''}

Track your shipment: ${trackingUrl}

© 2026 Snyder Logistics
  `;

  // Email options
  const mailOptions = {
    from: `"Snyder Logistics" <${process.env.SMTP_USER || 'noreply@snyderlogistics.com'}>`,
    to: recipients.join(', '),
    subject: `SNYDER LOGISTICS: Update for Shipment ${shipment.trackingId}`,
    text: textContent,
    html: htmlContent,
  };

  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail(mailOptions);
    
    console.log(`
📧 EMAIL SENT SUCCESSFULLY
   → To: ${recipients.join(', ')}
   → Subject: ${mailOptions.subject}
   → Message ID: ${info.messageId}
   → Tracking: ${shipment.trackingId}
   → Status: ${newStatus}
    `);
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`
📧 EMAIL FAILED
   → To: ${recipients.join(', ')}
   → Tracking: ${shipment.trackingId}
   → Error: ${error.message}
    `);
    
    // Don't throw - we don't want to fail the status update
    return { success: false, error: error.message };
  }
};

// Helper functions
const getStatusColor = (status) => {
  const colors = {
    'Pending': '#F59E0B',
    'In Transit': '#3B82F6',
    'Out for Delivery': '#8B5CF6',
    'Delivered': '#22C55E',
    'Cancelled': '#EF4444',
  };
  return colors[status] || '#6B7280';
};

const getStatusEmoji = (status) => {
  const emojis = {
    'Pending': '⏳',
    'In Transit': '🚚',
    'Out for Delivery': '📦',
    'Delivered': '✅',
    'Cancelled': '❌',
  };
  return emojis[status] || '📋';
};

module.exports = { sendStatusUpdateEmail };