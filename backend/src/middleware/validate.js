// Wraps any Zod schema into Express middleware. Validates req.body by
// default; pass { source: "query" } or { source: "params" } if needed.
function validate(schema, source = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return res.status(400).json({
        error: "Invalid input",
        details: result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Replace with the parsed (and type-coerced/trimmed) data.
    req[source] = result.data;
    next();
  };
}

module.exports = { validate };
