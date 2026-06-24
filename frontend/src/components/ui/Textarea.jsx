export default function Textarea({ label, error, id, className = "", ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="font-body text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`rounded-sm border bg-paper px-3.5 py-2.5 font-body text-ink placeholder:text-ink-soft/50 focus-visible:outline-2 focus-visible:outline-seal ${
          error ? "border-seal" : "border-line"
        } ${className}`}
        aria-invalid={!!error}
        {...props}
      />
      {error && <p className="font-body text-sm text-seal">{error}</p>}
    </div>
  );
}
