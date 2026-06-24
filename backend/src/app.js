const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const userRoutes = require("./routes/userRoutes");
const electionRoutes = require("./routes/electionRoutes");
const nominationRoutes = require("./routes/nominationRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const voteRoutes = require("./routes/voteRoutes");
const resultRoutes = require("./routes/resultRoutes");
const auditRoutes = require("./routes/auditRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const securityRoutes = require("./routes/securityRoutes");
const { generalLimiter } = require("./middleware/rateLimiter");
const { errorHandler } = require("./middleware/errorHandler");

const app = express();

// Trust first proxy (needed for correct req.ip behind a load balancer/Nginx)
app.set("trust proxy", 1);

// --- Security headers (checklist section 7) ---
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: "deny" },
    hsts: { maxAge: 63072000, includeSubDomains: true, preload: true },
  })
);

// --- CORS: explicit whitelist, never wildcard in production ---
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// Serves files written by middleware/upload.js. Filenames are random UUIDs
// (never the client's original name), so this is safe to expose without a
// directory listing - nothing here is guessable or executable.
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// Baseline rate limit on everything; specific routes layer stricter limits.
app.use("/api", generalLimiter);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api", departmentRoutes);
app.use("/api", userRoutes);
app.use("/api", electionRoutes);
app.use("/api", nominationRoutes);
app.use("/api", uploadRoutes);
app.use("/api", voteRoutes);
app.use("/api", resultRoutes);
app.use("/api", auditRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", notificationRoutes);
app.use("/api", securityRoutes);

// 404 for anything unmatched under /api
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

app.use(errorHandler);

module.exports = app;
