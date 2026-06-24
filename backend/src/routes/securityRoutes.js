const express = require("express");
const securityController = require("../controllers/securityController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");

const router = express.Router();
const adminOnly = hasRole("ADMIN", "SUPER_ADMIN");

router.get("/admin/security/flags", isAuthenticated, adminOnly, securityController.flags);
router.post("/admin/security/unlock/:userId", isAuthenticated, adminOnly, securityController.unlock);

module.exports = router;
