import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { getAuditLogs, exportReport } from "../../api/admin";
import { getErrorMessage } from "../../api/errors";
import { formatDateTime } from "../../lib/format";

const PAGE_SIZE = 50;

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [actionType, setActionType] = useState("");
  const [targetType, setTargetType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Applied filters (only update on explicit search)
  const [applied, setApplied] = useState({});

  const load = useCallback(
    (params, pg) => {
      setLoading(true);
      setLoadError("");
      getAuditLogs({ ...params, page: pg, pageSize: PAGE_SIZE })
        .then(({ total: t, logs: l }) => {
          setTotal(t);
          setLogs(l);
        })
        .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load audit log.")))
        .finally(() => setLoading(false));
    },
    []
  );

  useEffect(() => {
    load(applied, page);
  }, [load, applied, page]);

  function handleSearch(e) {
    e.preventDefault();
    const params = {};
    if (actionType.trim()) params.actionType = actionType.trim();
    if (targetType.trim()) params.targetType = targetType.trim();
    if (from) params.from = new Date(from).toISOString();
    if (to) params.to = new Date(to).toISOString();
    setApplied(params);
    setPage(1);
  }

  function handleClear() {
    setActionType("");
    setTargetType("");
    setFrom("");
    setTo("");
    setApplied({});
    setPage(1);
  }

  async function handleExport() {
    setExporting(true);
    try {
      const params = { type: "audit", ...applied };
      const response = await exportReport(params);
      const url = URL.createObjectURL(new Blob([response.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "audit-log-export.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    } finally {
      setExporting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell>
      <Link to="/admin" className="font-body text-sm text-ink-soft hover:text-ink">
        ← Admin dashboard
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">Audit log</h1>
        <Button
          id="btn-export-audit"
          variant="ghost"
          className="text-xs"
          disabled={exporting}
          onClick={handleExport}
        >
          {exporting ? "Exporting…" : "↓ Export CSV"}
        </Button>
      </div>

      {/* Filters */}
      <Card className="mt-4 p-4">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-3 items-end">
          <Input
            id="audit-filter-action"
            label="Action type"
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            placeholder="e.g. user.login"
            className="w-44"
          />
          <Input
            id="audit-filter-target"
            label="Target type"
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            placeholder="e.g. election"
            className="w-36"
          />
          <Input
            id="audit-filter-from"
            label="From"
            type="datetime-local"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <Input
            id="audit-filter-to"
            label="To"
            type="datetime-local"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
          <div className="flex gap-2 self-end pb-0.5">
            <Button id="btn-audit-search" type="submit" variant="secondary" className="text-xs px-3 py-1.5">
              Search
            </Button>
            <Button id="btn-audit-clear" type="button" variant="ghost" className="text-xs" onClick={handleClear}>
              Clear
            </Button>
          </div>
        </form>
      </Card>

      {loadError && <p className="mt-4 font-body text-sm text-seal">{loadError}</p>}

      {/* Table */}
      <Card className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[700px] border-collapse">
          <thead>
            <tr className="border-b border-line">
              {["Timestamp", "Action", "Actor", "Target", "IP"].map((h) => (
                <th
                  key={h}
                  className="px-4 py-3 text-left font-body text-xs font-semibold uppercase tracking-wider text-ink-soft"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 font-body text-sm text-ink-soft text-center">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && logs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 font-body text-sm text-ink-soft text-center">
                  No log entries match the current filter.
                </td>
              </tr>
            )}
            {!loading &&
              logs.map((log) => (
                <tr key={log.id} className="border-b border-line last:border-0 hover:bg-paper-dim transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-ink-soft whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink whitespace-nowrap">
                    {log.actionType}
                  </td>
                  <td className="px-4 py-3 font-body text-xs text-ink">
                    {log.actor ? (
                      <>
                        <p className="font-medium">{log.actor.fullName}</p>
                        <p className="text-ink-soft">{log.actor.universityEmail}</p>
                      </>
                    ) : (
                      <span className="text-ink-soft">system</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-soft whitespace-nowrap">
                    {log.targetType ? `${log.targetType} #${log.targetId}` : "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-soft whitespace-nowrap">
                    {log.ipAddress || "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between font-body text-sm text-ink-soft">
          <span>
            Showing page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex gap-2">
            <Button
              id="btn-audit-prev"
              variant="ghost"
              className="text-xs"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ← Prev
            </Button>
            <Button
              id="btn-audit-next"
              variant="ghost"
              className="text-xs"
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
