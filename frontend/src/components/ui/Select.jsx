export default function Select({ label, error, id, className = "", children, ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="font-body text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`rounded-sm border bg-paper px-3.5 py-2.5 font-body text-ink focus-visible:outline-2 focus-visible:outline-seal ${
          error ? "border-seal" : "border-line"
        } ${className}`}
        aria-invalid={!!error}
        {...props}
      >
        {children}
      </select>
      {error && <p className="font-body text-sm text-seal">{error}</p>}
    </div>
  );
}
