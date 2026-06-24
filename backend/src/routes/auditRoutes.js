const express = require("express");
const auditController = require("../controllers/auditController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");
const { validate } = require("../middleware/validate");
const { listAuditLogsQuerySchema } = require("../validators/auditValidators");

const router = express.Router();

router.get(
  "/admin/audit-logs",
  isAuthenticated,
  hasRole("ADMIN", "SUPER_ADMIN"),
  validate(listAuditLogsQuerySchema, "query"),
  auditController.list
);

module.exports = router;
