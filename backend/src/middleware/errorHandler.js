// Centralized error handler. Per the security checklist: generic messages
// to the client, full context in server logs only.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // eslint-disable-next-line no-console
  console.error({
    message: err.message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
    userId: req.user ? req.user.id : null,
  });

  const status = err.status || 500;
  const clientMessage =
    status < 500 ? err.message : "Something went wrong. Please try again later.";

  res.status(status).json({ error: clientMessage });
}

module.exports = { errorHandler };
