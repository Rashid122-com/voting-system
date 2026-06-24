const express = require("express");
const departmentController = require("../controllers/departmentController");

const router = express.Router();

// Public on purpose - needed by the registration form before signup exists.
// Read-only reference data, nothing sensitive.
router.get("/departments", departmentController.list);

module.exports = router;
