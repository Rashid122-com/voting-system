export default function Seal({ label = "RECORDED" }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        viewBox="0 0 120 120"
        className="h-28 w-28"
        style={{ animation: "stampIn 0.5s ease-out", transformOrigin: "50% 50%" }}
        role="img"
        aria-label={label}
      >
        <circle cx="60" cy="60" r="54" fill="none" stroke="var(--color-seal)" strokeWidth="3" />
        <circle cx="60" cy="60" r="44" fill="none" stroke="var(--color-seal)" strokeWidth="1.5" />
        <path
          d="M38 62 L54 77 L84 44"
          fill="none"
          stroke="var(--color-seal)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-seal">{label}</p>
    </div>
  );
}
