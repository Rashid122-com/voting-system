const dtFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const dFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

export function formatDateTime(value) {
  if (!value) return "";
  return dtFormatter.format(new Date(value));
}

export function formatDate(value) {
  if (!value) return "";
  return dFormatter.format(new Date(value));
}
