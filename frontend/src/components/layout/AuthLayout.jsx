import Letterhead from "../layout/Letterhead";

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-paper">
      <Letterhead />
      <main className="mx-auto flex max-w-md flex-col px-6 py-14">
        <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 font-body text-sm text-ink-soft">{subtitle}</p>}
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
