export default function Button({ variant = "primary", className = "", children, ...props }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-body text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

  const variants = {
    primary: "bg-seal text-paper hover:bg-seal-dark",
    secondary: "border border-ink text-ink hover:bg-ink hover:text-paper",
    ghost: "text-ink-soft hover:text-ink",
    danger: "border border-seal text-seal hover:bg-seal hover:text-paper",
  };

  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
