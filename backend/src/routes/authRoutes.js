const express = require("express");
const authController = require("../controllers/authController");
const { validate } = require("../middleware/validate");
const { isAuthenticated } = require("../middleware/auth");
const { authLimiter, resendLimiter, generalLimiter } = require("../middleware/rateLimiter");
const {
  registerSchema,
  verifySchema,
  resendVerificationSchema,
  loginSchema,
} = require("../validators/authValidators");

const router = express.Router();

router.post("/register", authLimiter, validate(registerSchema), authController.register);
router.post("/verify", authLimiter, validate(verifySchema), authController.verify);
router.post(
  "/resend-verification",
  resendLimiter,
  validate(resendVerificationSchema),
  authController.resendVerification
);
router.post("/login", authLimiter, validate(loginSchema), authController.login);
router.post("/refresh", generalLimiter, authController.refresh);
router.post("/logout", generalLimiter, isAuthenticated, authController.logout);

module.exports = router;
