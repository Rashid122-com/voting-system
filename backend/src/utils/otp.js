const crypto = require("crypto");

// 6-digit numeric OTP, suitable for email display.
function generateOtp() {
  return crypto.randomInt(100000, 999999).toString();
}

// Longer random token for link-based verification (sent as a URL param).
function generateVerificationToken() {
  return crypto.randomBytes(32).toString("hex");
}

module.exports = { generateOtp, generateVerificationToken };
