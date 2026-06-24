const prisma = require("../config/prisma");
const { logAction } = require("../middleware/auditLogger");

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getMe({ userId }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      universityEmail: true,
      fullName: true,
      role: true,
      departmentId: true,
      batchYear: true,
      isVerified: true,
      createdAt: true,
    },
  });
  if (!user) throw httpError("User not found.", 404);
  return user;
}

async function listUsers({ role, departmentId, isVerified, search, page, pageSize }) {
  const where = {};
  if (role) where.role = role;
  if (departmentId) where.departmentId = departmentId;
  if (isVerified !== undefined) where.isVerified = isVerified;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: "insensitive" } },
      { universityEmail: { contains: search, mode: "insensitive" } },
    ];
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: {
        id: true,
        universityEmail: true,
        fullName: true,
        role: true,
        departmentId: true,
        batchYear: true,
        isVerified: true,
        isLocked: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { total, page, pageSize, users };
}

// FR3.2/REST design - SuperAdmin only, enforced at the route level via
// hasRole; this function just does the write + audit trail.
async function updateUserRole({ targetUserId, newRole, actorUserId, req }) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw httpError("User not found.", 404);

  const updated = await prisma.user.update({ where: { id: targetUserId }, data: { role: newRole } });

  await logAction({
    actorUserId,
    actionType: "user.role_changed",
    targetType: "user",
    targetId: targetUserId,
    metadata: { from: target.role, to: newRole },
    req,
  });

  return { id: updated.id, role: updated.role };
}

module.exports = { getMe, listUsers, updateUserRole };
