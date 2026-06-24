const notificationService = require("../services/notificationService");

async function mine(req, res, next) {
  try {
    const result = await notificationService.listMyNotifications({
      userId: req.user.id,
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function resend(req, res, next) {
  try {
    const result = await notificationService.resendNotification({
      notificationId: Number(req.params.id),
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { mine, resend };
