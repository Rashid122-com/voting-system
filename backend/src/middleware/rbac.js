// Deliberately separate from isAuthenticated. Authentication answers
// "who are you", authorization answers "are you allowed to do this".
// Collapsing the two into one check is a common source of privilege
// escalation bugs, so they stay as two middlewares chained in the route.
function hasRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      // isAuthenticated should always run first; this is a safety net.
      return res.status(401).json({ error: "Authentication required" });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }

    next();
  };
}

module.exports = { hasRole };
