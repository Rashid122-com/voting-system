const styles = {
  verified: "bg-verified-soft text-verified",
  warn: "bg-warn-soft text-warn",
  neutral: "bg-paper-dim text-ink-soft",
};

export default function Badge({ tone = "neutral", children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-body text-xs font-medium ${styles[tone]}`}
    >
      {children}
    </span>
  );
}
