const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");
const { sendEmail } = require("./emailService");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function listMyNotifications({ userId, page = 1, pageSize = 25 }) {
  const [total, notifications] = await Promise.all([
    prisma.notification.count({ where: { userId } }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { total, page, pageSize, notifications };
}

// FR11.7 — failed sends are retryable. The original HTML body isn't stored
// (only a stripped preview, per the Notification schema), so the retry
// re-sends a short, honest notice rather than reconstructing the original
// formatting — good enough for a "you may have missed this" nudge, and
// it still goes out under the same `type` and to the same recipient.
async function resendNotification({ notificationId, actorUserId, req }) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    include: { user: { select: { id: true, universityEmail: true } } },
  });
  if (!notification) throw httpError("Notification not found.", 404);

  await prisma.notification.update({
    where: { id: notificationId },
    data: { retryCount: notification.retryCount + 1 },
  });

  await sendEmail({
    userId: notification.user.id,
    to: notification.user.universityEmail,
    type: notification.type,
    subject: notification.subject,
    html: `<p>${notification.bodyPreview || "Please log in to the voting system for the latest update."}</p>`,
  });

  await logAction({
    actorUserId,
    actionType: "notification.resent",
    targetType: "notification",
    targetId: notificationId,
    req,
  });

  return { message: "Notification resent." };
}

module.exports = { listMyNotifications, resendNotification };
