const express = require("express");
const notificationController = require("../controllers/notificationController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");

const router = express.Router();

router.get("/notifications/mine", isAuthenticated, notificationController.mine);

// Infrequent admin action - the global rate limiter applied in app.js is
// sufficient here, no need for a dedicated one.
router.post(
  "/admin/notifications/:id/resend",
  isAuthenticated,
  hasRole("ADMIN", "SUPER_ADMIN"),
  notificationController.resend
);

module.exports = router;
