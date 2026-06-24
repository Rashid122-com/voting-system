const express = require("express");
const dashboardController = require("../controllers/dashboardController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");
const { validate } = require("../middleware/validate");
const { exportQuerySchema } = require("../validators/dashboardValidators");

const router = express.Router();
const adminOnly = hasRole("ADMIN", "SUPER_ADMIN");

router.get("/admin/dashboard/turnout/:electionId", isAuthenticated, adminOnly, dashboardController.turnout);
router.get("/admin/dashboard/overview", isAuthenticated, adminOnly, dashboardController.overview);
router.get(
  "/admin/reports/export",
  isAuthenticated,
  adminOnly,
  validate(exportQuerySchema, "query"),
  dashboardController.exportReport
);

module.exports = router;
