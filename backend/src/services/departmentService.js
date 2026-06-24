const prisma = require("../config/prisma");

// Departments are static reference data (seeded once via prisma/seed.js),
// not something any role creates/edits through the API - so this is
// intentionally the only department-related endpoint in the system.
async function listDepartments() {
  return prisma.department.findMany({ orderBy: { name: "asc" } });
}

module.exports = { listDepartments };
