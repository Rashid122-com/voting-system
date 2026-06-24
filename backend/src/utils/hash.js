const bcrypt = require("bcryptjs");

const SALT_ROUNDS = 12; // Security checklist minimum: bcrypt cost >= 12

async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

async function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

async function hashToken(plainToken) {
  // Verification tokens / OTPs are hashed the same way as passwords before
  // storage so a DB leak doesn't hand out usable tokens.
  return bcrypt.hash(plainToken, SALT_ROUNDS);
}

async function verifyToken(plainToken, tokenHash) {
  return bcrypt.compare(plainToken, tokenHash);
}

module.exports = { hashPassword, verifyPassword, hashToken, verifyToken };
