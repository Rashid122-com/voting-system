const { verifyAccessToken } = require("../utils/jwt");
const prisma = require("../config/prisma");

// FR3.5 — every protected endpoint must check both authentication AND
// authorization. This middleware only handles authentication (identity).
// Role/permission checks live in middleware/rbac.js and run AFTER this.
async function isAuthenticated(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ error: "Authentication required" });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // Re-fetch the user rather than trusting the JWT payload's role claim
    // blindly — if an admin's role was revoked mid-session, this catches it
    // on the very next request instead of waiting for token expiry.
    const user = await prisma.user.findUnique({ where: { id: decoded.sub } });

    if (!user || user.isLocked) {
      return res.status(401).json({ error: "Account unavailable" });
    }

    req.user = {
      id: user.id,
      role: user.role,
      universityEmail: user.universityEmail,
      isVerified: user.isVerified,
    };

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { isAuthenticated };
