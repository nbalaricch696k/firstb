/**
 * Snyder Logistics - Tracking ID Generator
 * Generates unique tracking IDs in format: SNY-XXXXXX-YYYY
 * X = timestamp snippet (last 6 digits)
 * Y = random uppercase letters (3 chars)
 */

const generateTrackingId = () => {
  // Get current timestamp and extract last 6 digits
  const timestamp = Date.now().toString();
  const timestampSnippet = timestamp.slice(-6);

  // Generate 3 random uppercase letters
  const randomLetters = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < 3; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  // Format: SNY-XXXXXX-YYY
  const trackingId = `SNY-${timestampSnippet}-${randomLetters()}`;

  return trackingId;
};

module.exports = { generateTrackingId };