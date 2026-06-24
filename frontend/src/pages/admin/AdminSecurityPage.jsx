import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { getSecurityFlags, unlockUser } from "../../api/admin";
import { getErrorMessage } from "../../api/errors";
import { formatDateTime } from "../../lib/format";

function SectionHeader({ children }) {
  return (
    <h2 className="font-display text-lg font-semibold text-ink">{children}</h2>
  );
}

function EmptyState({ message }) {
  return (
    <p className="py-3 font-body text-sm text-verified">{message}</p>
  );
}

function IpTable({ rows, columns, keyField }) {
  if (rows.length === 0) return <EmptyState message="No suspicious IPs detected in the last 24 hours." />;
  return (
    <div className="overflow-x-auto mt-3">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line">
            {columns.map((col) => (
              <th key={col.key} className="px-3 py-2 text-left font-body text-xs font-semibold uppercase tracking-wider text-ink-soft">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[keyField]} className="border-b border-line last:border-0">
              {columns.map((col) => (
                <td key={col.key} className="px-3 py-2 font-mono text-xs text-ink">
                  {row[col.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminSecurityPage() {
  const [flags, setFlags] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [unlocking, setUnlocking] = useState(null); // userId being unlocked
  const [unlockErrors, setUnlockErrors] = useState({}); // { [userId]: string }

  const load = useCallback(() => {
    getSecurityFlags()
      .then(setFlags)
      .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load security flags.")));
  }, []);

  useEffect(() => {
    load();
    // Refresh every 60 s — locked accounts may be time-limited
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, [load]);

  async function handleUnlock(userId) {
    setUnlocking(userId);
    setUnlockErrors((prev) => ({ ...prev, [userId]: "" }));
    try {
      await unlockUser(userId);
      load();
    } catch (err) {
      setUnlockErrors((prev) => ({ ...prev, [userId]: getErrorMessage(err) }));
    } finally {
      setUnlocking(null);
    }
  }

  if (loadError) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{loadError}</p>
      </AppShell>
    );
  }

  if (!flags) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading security data…</p>
      </AppShell>
    );
  }

  const totalAlerts =
    flags.suspiciousLoginIps.length +
    flags.suspiciousRegistrationIps.length +
    flags.lockedAccounts.length;

  return (
    <AppShell>
      <Link to="/admin" className="font-body text-sm text-ink-soft hover:text-ink">
        ← Admin dashboard
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">Security panel</h1>
        {totalAlerts > 0 && (
          <Badge tone="warn">{totalAlerts} flag{totalAlerts !== 1 ? "s" : ""}</Badge>
        )}
        {totalAlerts === 0 && (
          <Badge tone="verified">All clear</Badge>
        )}
      </div>
      <p className="mt-1 font-body text-sm text-ink-soft">
        Data covers the last {flags.windowHours}h. Refreshes automatically every 60 s.
      </p>

      {/* Suspicious logins */}
      <Card className="mt-6 p-6">
        <SectionHeader>Suspicious login IPs</SectionHeader>
        <p className="mt-0.5 font-body text-sm text-ink-soft">
          IPs with ≥ 10 failed login attempts in the last 24 h.
        </p>
        <IpTable
          rows={flags.suspiciousLoginIps}
          keyField="ipAddress"
          columns={[
            { key: "ipAddress", label: "IP address" },
            { key: "failedAttempts", label: "Failed attempts" },
          ]}
        />
      </Card>

      {/* Suspicious registrations */}
      <Card className="mt-4 p-6">
        <SectionHeader>Suspicious registration IPs</SectionHeader>
        <p className="mt-0.5 font-body text-sm text-ink-soft">
          IPs with ≥ 5 new account registrations in the last 24 h.
        </p>
        <IpTable
          rows={flags.suspiciousRegistrationIps}
          keyField="ipAddress"
          columns={[
            { key: "ipAddress", label: "IP address" },
            { key: "registrations", label: "Registrations" },
          ]}
        />
      </Card>

      {/* Locked accounts */}
      <Card className="mt-4 p-6">
        <SectionHeader>Locked accounts</SectionHeader>
        <p className="mt-0.5 font-body text-sm text-ink-soft">
          Accounts currently locked due to repeated failed logins.
        </p>

        {flags.lockedAccounts.length === 0 ? (
          <EmptyState message="No accounts are currently locked." />
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-line">
                  {["Name", "Email", "Locked until", "Failed attempts", ""].map((h) => (
                    <th
                      key={h}
                      className="px-3 py-2 text-left font-body text-xs font-semibold uppercase tracking-wider text-ink-soft"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {flags.lockedAccounts.map((u) => (
                  <tr key={u.id} className="border-b border-line last:border-0">
                    <td className="px-3 py-2 font-body text-sm text-ink whitespace-nowrap">{u.fullName}</td>
                    <td className="px-3 py-2 font-mono text-xs text-ink-soft whitespace-nowrap">{u.universityEmail}</td>
                    <td className="px-3 py-2 font-mono text-xs text-ink-soft whitespace-nowrap">
                      {u.lockedUntil ? formatDateTime(u.lockedUntil) : "Indefinite"}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-ink text-center">{u.failedLoginAttempts}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-1 items-start">
                        <Button
                          id={`btn-unlock-${u.id}`}
                          variant="ghost"
                          className="text-xs text-verified"
                          disabled={unlocking === u.id}
                          onClick={() => handleUnlock(u.id)}
                        >
                          {unlocking === u.id ? "Unlocking…" : "Unlock"}
                        </Button>
                        {unlockErrors[u.id] && (
                          <p className="font-body text-xs text-seal">{unlockErrors[u.id]}</p>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
