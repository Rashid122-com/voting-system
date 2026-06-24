const express = require("express");
const electionController = require("../controllers/electionController");
const positionController = require("../controllers/positionController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");
const { validate } = require("../middleware/validate");
const {
  createElectionSchema,
  updateElectionSchema,
  statusTransitionSchema,
  createPositionSchema,
  updatePositionSchema,
} = require("../validators/electionValidators");

const router = express.Router();
const adminOnly = hasRole("ADMIN", "SUPER_ADMIN");

// --- Module 4: Election Management ---
router.post(
  "/admin/elections",
  isAuthenticated,
  adminOnly,
  validate(createElectionSchema),
  electionController.create
);
router.get("/elections", isAuthenticated, electionController.list);
router.get("/elections/:id", isAuthenticated, electionController.getById);
router.patch(
  "/admin/elections/:id",
  isAuthenticated,
  adminOnly,
  validate(updateElectionSchema),
  electionController.update
);
router.patch(
  "/admin/elections/:id/status",
  isAuthenticated,
  adminOnly,
  validate(statusTransitionSchema),
  electionController.transitionStatus
);
router.delete("/admin/elections/:id", isAuthenticated, adminOnly, electionController.remove);

// --- Module 6: Ballot / Position Design ---
router.post(
  "/admin/elections/:electionId/positions",
  isAuthenticated,
  adminOnly,
  validate(createPositionSchema),
  positionController.create
);
router.get("/elections/:electionId/positions", isAuthenticated, positionController.list);
router.patch(
  "/admin/positions/:id",
  isAuthenticated,
  adminOnly,
  validate(updatePositionSchema),
  positionController.update
);

module.exports = router;
