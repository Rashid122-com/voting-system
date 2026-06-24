// Backend validation errors look like:
//   { error: "Invalid input", details: [{ path: "password", message: "..." }] }
// Anything else (404, 409, 429, generic 400 thrown from a service) just has
// { error: "some message" }.
export function getFieldErrors(err) {
  const details = err?.response?.data?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => {
    acc[d.path] = d.message;
    return acc;
  }, {});
}

export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  return err?.response?.data?.error || fallback;
}
