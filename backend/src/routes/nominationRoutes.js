const express = require("express");
const nominationController = require("../controllers/nominationController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");
const { validate } = require("../middleware/validate");
const { nominationLimiter } = require("../middleware/rateLimiter");
const { createNominationSchema, rejectNominationSchema } = require("../validators/nominationValidators");

const router = express.Router();
const adminOnly = hasRole("ADMIN", "SUPER_ADMIN");

router.post(
  "/elections/:electionId/nominations",
  isAuthenticated,
  nominationLimiter,
  validate(createNominationSchema),
  nominationController.apply
);
router.get("/elections/:electionId/nominations/mine", isAuthenticated, nominationController.listMine);
router.get(
  "/admin/elections/:electionId/nominations",
  isAuthenticated,
  adminOnly,
  nominationController.listForAdmin
);
router.patch("/admin/nominations/:id/approve", isAuthenticated, adminOnly, nominationController.approve);
router.patch(
  "/admin/nominations/:id/reject",
  isAuthenticated,
  adminOnly,
  validate(rejectNominationSchema),
  nominationController.reject
);

module.exports = router;
