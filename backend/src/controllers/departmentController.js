const departmentService = require("../services/departmentService");

async function list(req, res, next) {
  try {
    const departments = await departmentService.listDepartments();
    res.status(200).json(departments);
  } catch (err) {
    next(err);
  }
}

module.exports = { list };
