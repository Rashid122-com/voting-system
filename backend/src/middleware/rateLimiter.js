const rateLimit = require("express-rate-limit");

function buildLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true, // sends RateLimit-* headers
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({ error: message || "Too many requests, please try again later." });
    },
  });
}

// FR1.6, security checklist: auth endpoints 5 req / 15 min per IP
const authLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Too many attempts. Please wait 15 minutes before trying again.",
});

// General API: 60 req / min per IP
const generalLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 60,
});

// Resend verification email: max 3 per hour per IP (also enforced per-email
// in the service layer, since IP-based limiting alone isn't enough here)
const resendLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: "Too many resend requests. Please wait before requesting another verification email.",
});

// Vote casting: stricter than general API, this is the highest-value
// endpoint to protect against scripted abuse (FR7.9, FR12.1)
const voteLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 5,
  message: "Too many requests to the voting endpoint.",
});

// Candidate nomination applications: 10 per hour per IP
const nominationLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Too many nomination attempts. Please wait before trying again.",
});

// File uploads: 5 per minute per IP (security checklist section 2)
const uploadLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 5,
  message: "Too many upload attempts. Please wait before trying again.",
});

module.exports = {
  authLimiter,
  generalLimiter,
  resendLimiter,
  voteLimiter,
  nominationLimiter,
  uploadLimiter,
};
