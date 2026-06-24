const express = require("express");
const userController = require("../controllers/userController");
const { isAuthenticated } = require("../middleware/auth");
const { hasRole } = require("../middleware/rbac");
const { validate } = require("../middleware/validate");
const { updateRoleSchema, listUsersQuerySchema } = require("../validators/userValidators");

const router = express.Router();

router.get("/users/me", isAuthenticated, userController.me);

router.get(
  "/admin/users",
  isAuthenticated,
  hasRole("ADMIN", "SUPER_ADMIN"),
  validate(listUsersQuerySchema, "query"),
  userController.list
);

// Role changes are SuperAdmin-only - higher bar than the general admin
// routes, since this can grant another account admin/super-admin power.
router.patch(
  "/admin/users/:id/role",
  isAuthenticated,
  hasRole("SUPER_ADMIN"),
  validate(updateRoleSchema),
  userController.updateRole
);

module.exports = router;
