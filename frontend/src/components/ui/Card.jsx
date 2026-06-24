export default function Card({ children, className = "", stub = false }) {
  return (
    <div
      className={`rounded-md border border-line bg-white/70 shadow-sm ${stub ? "stub-edge" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
