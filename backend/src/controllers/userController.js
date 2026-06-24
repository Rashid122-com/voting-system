const userService = require("../services/userService");

async function me(req, res, next) {
  try {
    const user = await userService.getMe({ userId: req.user.id });
    res.status(200).json(user);
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const result = await userService.listUsers(req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function updateRole(req, res, next) {
  try {
    const result = await userService.updateUserRole({
      targetUserId: Number(req.params.id),
      newRole: req.body.role,
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { me, list, updateRole };
