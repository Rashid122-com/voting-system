const express = require("express");
const resultController = require("../controllers/resultController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");
const { validate } = require("../middleware/validate");
const { authLimiter } = require("../middleware/rateLimiter");
const { publishSchema } = require("../validators/resultValidators");

const router = express.Router();
const adminOnly = hasRole("ADMIN", "SUPER_ADMIN");

// Manual tally trigger - backup to the scheduler in jobs/electionScheduler.js
router.post("/admin/elections/:id/tally", isAuthenticated, adminOnly, resultController.tally);

router.get("/elections/:id/results", isAuthenticated, resultController.getResults);

// Two-step publish: request a code, then confirm it. Re-uses the
// auth-style rate limit since this is a sensitive, low-frequency action.
router.post(
  "/admin/elections/:id/publish/request-code",
  isAuthenticated,
  adminOnly,
  authLimiter,
  resultController.requestPublishCode
);
router.post(
  "/admin/elections/:id/publish",
  isAuthenticated,
  adminOnly,
  authLimiter,
  validate(publishSchema),
  resultController.publish
);

module.exports = router;
