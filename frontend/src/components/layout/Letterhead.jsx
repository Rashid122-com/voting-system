import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Button from "../ui/Button";

function SealMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="14" cy="14" r="12.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M9 14.5 L12.5 18 L19 10.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Letterhead() {
  const { user, logout } = useAuth();

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  return (
    <header className="border-b border-ink bg-ink text-paper">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-3">
          <SealMark />
          <div>
            <p className="font-display text-lg leading-tight">Institutional Voting System</p>
            <p className="text-xs text-paper/70">Secure elections, verifiably counted</p>
          </div>
        </Link>

        {user && (
          <div className="flex items-center gap-4 text-sm">
            {isAdmin && (
              <nav className="hidden items-center gap-3 sm:flex" aria-label="Admin navigation">
                <Link
                  to="/admin"
                  className="font-body text-xs font-medium text-paper/70 hover:text-paper transition-colors"
                >
                  Dashboard
                </Link>
                <Link
                  to="/admin/audit"
                  className="font-body text-xs font-medium text-paper/70 hover:text-paper transition-colors"
                >
                  Audit
                </Link>
                <Link
                  to="/admin/security"
                  className="font-body text-xs font-medium text-paper/70 hover:text-paper transition-colors"
                >
                  Security
                </Link>
                <span className="h-3 w-px bg-paper/30" aria-hidden="true" />
              </nav>
            )}
            <span className="hidden text-paper/80 sm:inline">{user.fullName}</span>
            <Button variant="ghost" className="text-paper/80 hover:text-paper" onClick={logout}>
              Log out
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

