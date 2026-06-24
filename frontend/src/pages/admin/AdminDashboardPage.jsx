import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { getDashboardOverview, exportReport } from "../../api/admin";
import { getErrorMessage } from "../../api/errors";
import { statusMeta } from "../../lib/electionStatus";
import { formatDate } from "../../lib/format";

function StatCard({ label, value, sub }) {
  return (
    <Card className="flex flex-col gap-1 p-5">
      <p className="font-body text-xs font-medium uppercase tracking-widest text-ink-soft">{label}</p>
      <p className="font-display text-3xl font-semibold text-ink">{value}</p>
      {sub && <p className="font-body text-sm text-ink-soft">{sub}</p>}
    </Card>
  );
}

function TurnoutBar({ voted, eligible }) {
  const pct = eligible > 0 ? Math.round((voted / eligible) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-dim">
        <div
          className="h-full rounded-full bg-verified transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="font-mono text-xs text-ink-soft w-10 text-right">{pct}%</span>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [elections, setElections] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [exporting, setExporting] = useState(null); // "turnout-{id}" | "audit"

  const load = useCallback(() => {
    getDashboardOverview()
      .then(setElections)
      .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load overview.")));
  }, []);

  useEffect(() => {
    load();
    // Live turnout during active VOTING elections — refresh every 30 s
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [load]);

  async function handleExport(params, filename) {
    const key = filename;
    setExporting(key);
    try {
      const response = await exportReport(params);
      const url = URL.createObjectURL(new Blob([response.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      /* silently ignore for now — could show a toast */
    } finally {
      setExporting(null);
    }
  }

  if (loadError) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{loadError}</p>
      </AppShell>
    );
  }

  if (!elections) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading dashboard…</p>
      </AppShell>
    );
  }

  const byStatus = elections.reduce((acc, e) => {
    acc[e.status] = (acc[e.status] || 0) + 1;
    return acc;
  }, {});

  const totalEligible = elections.reduce((s, e) => s + e.eligibleCount, 0);
  const totalVoted = elections.reduce((s, e) => s + e.votedCount, 0);

  return (
    <AppShell>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Admin dashboard</h1>
        <Link to="/admin/elections/new">
          <Button id="btn-new-election">+ New election</Button>
        </Link>
      </div>

      {/* Headline stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total elections" value={elections.length} />
        <StatCard label="Active (voting)" value={byStatus["VOTING"] || 0} />
        <StatCard label="Nominations open" value={byStatus["NOMINATION"] || 0} />
        <StatCard
          label="Overall turnout"
          value={totalEligible > 0 ? `${Math.round((totalVoted / totalEligible) * 100)}%` : "—"}
          sub={`${totalVoted} / ${totalEligible} eligible`}
        />
      </div>

      {/* Per-election rows */}
      <Card className="mt-8 divide-y divide-line overflow-hidden">
        {elections.length === 0 && (
          <p className="p-6 font-body text-sm text-ink-soft">No elections yet.</p>
        )}
        {elections.map((e) => {
          const meta = statusMeta(e.status);
          return (
            <div key={e.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <Link
                    to={`/admin/elections/${e.id}`}
                    className="font-display text-base font-semibold text-ink hover:text-seal truncate"
                  >
                    {e.title}
                  </Link>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>
                <p className="mt-1 font-body text-xs text-ink-soft">
                  Voting {formatDate(e.votingStart)} → {formatDate(e.votingEnd)}
                </p>
                {e.eligibleCount > 0 && (
                  <div className="mt-2 max-w-xs">
                    <TurnoutBar voted={e.votedCount} eligible={e.eligibleCount} />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link to={`/admin/elections/${e.id}/nominations`}>
                  <Button id={`btn-nominations-${e.id}`} variant="secondary" className="text-xs px-3 py-1.5">
                    Nominations ({e.nominationCount})
                  </Button>
                </Link>
                <Button
                  id={`btn-export-turnout-${e.id}`}
                  variant="ghost"
                  className="text-xs"
                  disabled={exporting === `turnout-${e.id}.csv`}
                  onClick={() =>
                    handleExport(
                      { type: "turnout", electionId: e.id },
                      `turnout-election-${e.id}.csv`
                    )
                  }
                >
                  {exporting === `turnout-${e.id}.csv` ? "Exporting…" : "↓ Turnout CSV"}
                </Button>
              </div>
            </div>
          );
        })}
      </Card>

      {/* Global exports */}
      <div className="mt-6 flex gap-3">
        <Button
          id="btn-export-audit-all"
          variant="ghost"
          className="text-xs"
          disabled={exporting === "audit-log-export.csv"}
          onClick={() =>
            handleExport({ type: "audit" }, "audit-log-export.csv")
          }
        >
          {exporting === "audit-log-export.csv" ? "Exporting…" : "↓ Full audit log CSV"}
        </Button>
        <Link to="/admin/audit" className="font-body text-sm text-ink-soft hover:text-ink self-center">
          Browse audit log →
        </Link>
        <Link to="/admin/security" className="font-body text-sm text-ink-soft hover:text-ink self-center">
          Security panel →
        </Link>
      </div>
    </AppShell>
  );
}
