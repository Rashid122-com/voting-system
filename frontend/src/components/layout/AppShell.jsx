import Letterhead from "./Letterhead";

export default function AppShell({ children }) {
  return (
    <div className="min-h-screen bg-paper">
      <Letterhead />
      <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
    </div>
  );
}
