const securityService = require("../services/securityService");

async function flags(req, res, next) {
  try {
    const result = await securityService.getFlags();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function unlock(req, res, next) {
  try {
    const result = await securityService.unlockUser({
      userId: Number(req.params.userId),
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { flags, unlock };
