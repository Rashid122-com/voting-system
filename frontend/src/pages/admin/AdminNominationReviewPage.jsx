import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Textarea from "../../components/ui/Textarea";
import { listNominationsForAdmin, approveNomination, rejectNomination } from "../../api/admin";
import { getElection } from "../../api/elections";
import { getErrorMessage } from "../../api/errors";
import { nominationStatusMeta } from "../../lib/nominationStatus";
import { formatDateTime } from "../../lib/format";

const STATUS_OPTIONS = ["ALL", "PENDING", "APPROVED", "REJECTED"];

function CandidateCard({ nomination, onRefresh }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const meta = nominationStatusMeta(nomination.status);

  async function handleApprove() {
    setBusy(true);
    setErr("");
    try {
      await approveNomination(nomination.id);
      onRefresh();
    } catch (e) {
      setErr(getErrorMessage(e));
      setBusy(false);
    }
  }

  async function handleReject() {
    setBusy(true);
    setErr("");
    try {
      await rejectNomination(nomination.id, reason.trim() || undefined);
      setRejectOpen(false);
      setReason("");
      onRefresh();
    } catch (e) {
      setErr(getErrorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
      {/* Photo */}
      <div className="shrink-0">
        {nomination.photoUrl ? (
          <img
            src={nomination.photoUrl}
            alt={`${nomination.user.fullName} candidate photo`}
            className="h-20 w-20 rounded-sm border border-line object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-sm border border-line bg-paper-dim">
            <span className="font-display text-2xl text-ink-soft">
              {nomination.user.fullName.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-body font-medium text-ink">{nomination.user.fullName}</p>
          <p className="font-body text-sm text-ink-soft">{nomination.user.universityEmail}</p>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>
        <p className="mt-0.5 font-body text-xs text-ink-soft">
          Applied {formatDateTime(nomination.createdAt)}
        </p>

        {nomination.manifesto && (
          <details className="mt-2">
            <summary className="cursor-pointer font-body text-sm text-ink-soft hover:text-ink">
              View manifesto
            </summary>
            <p className="mt-2 whitespace-pre-line font-body text-sm text-ink leading-relaxed max-h-48 overflow-y-auto pr-2">
              {nomination.manifesto}
            </p>
          </details>
        )}

        {nomination.status === "REJECTED" && nomination.rejectionReason && (
          <p className="mt-2 font-body text-sm text-ink-soft">
            Reason: {nomination.rejectionReason}
          </p>
        )}

        {err && <p className="mt-2 font-body text-xs text-seal">{err}</p>}

        {nomination.status === "PENDING" && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              id={`btn-approve-${nomination.id}`}
              variant="secondary"
              className="text-xs px-3 py-1.5 border-verified text-verified hover:bg-verified hover:text-paper"
              disabled={busy}
              onClick={handleApprove}
            >
              {busy && !rejectOpen ? "Approving…" : "Approve"}
            </Button>
            {!rejectOpen ? (
              <Button
                id={`btn-open-reject-${nomination.id}`}
                variant="ghost"
                className="text-xs text-seal"
                disabled={busy}
                onClick={() => setRejectOpen(true)}
              >
                Reject…
              </Button>
            ) : (
              <div className="flex flex-col gap-2 w-full max-w-sm">
                <Textarea
                  id={`reject-reason-${nomination.id}`}
                  label="Rejection reason (optional)"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    id={`btn-confirm-reject-${nomination.id}`}
                    variant="danger"
                    className="text-xs px-3 py-1.5"
                    disabled={busy}
                    onClick={handleReject}
                  >
                    {busy ? "Rejecting…" : "Confirm reject"}
                  </Button>
                  <Button
                    id={`btn-cancel-reject-${nomination.id}`}
                    variant="ghost"
                    className="text-xs"
                    onClick={() => setRejectOpen(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function AdminNominationReviewPage() {
  const { id } = useParams();

  const [election, setElection] = useState(null);
  const [nominations, setNominations] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [filterPosition, setFilterPosition] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("PENDING");

  const load = useCallback(() => {
    Promise.all([getElection(id), listNominationsForAdmin(id)])
      .then(([e, noms]) => {
        setElection(e);
        setNominations(noms);
      })
      .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load nominations.")));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loadError) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{loadError}</p>
      </AppShell>
    );
  }

  if (!election || !nominations) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading…</p>
      </AppShell>
    );
  }

  const positions = election.positions || [];

  const filtered = nominations.filter((n) => {
    const posMatch = filterPosition === "ALL" || String(n.positionId) === filterPosition;
    const statusMatch = filterStatus === "ALL" || n.status === filterStatus;
    return posMatch && statusMatch;
  });

  const pendingCount = nominations.filter((n) => n.status === "PENDING").length;

  return (
    <AppShell>
      <Link to={`/admin/elections/${id}`} className="font-body text-sm text-ink-soft hover:text-ink">
        ← Back to election
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-2">
        <h1 className="font-display text-2xl font-semibold text-ink">
          Nominations — {election.title}
        </h1>
        {pendingCount > 0 && (
          <Badge tone="warn">{pendingCount} pending</Badge>
        )}
      </div>

      {/* Filters */}
      <div className="mt-4 flex flex-wrap gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-position" className="font-body text-xs text-ink-soft">Position</label>
          <select
            id="filter-position"
            value={filterPosition}
            onChange={(e) => setFilterPosition(e.target.value)}
            className="rounded-sm border border-line bg-paper px-3 py-1.5 font-body text-sm text-ink focus:outline-none focus:ring-2 focus:ring-seal/40"
          >
            <option value="ALL">All positions</option>
            {positions.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-status" className="font-body text-xs text-ink-soft">Status</label>
          <select
            id="filter-status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-sm border border-line bg-paper px-3 py-1.5 font-body text-sm text-ink focus:outline-none focus:ring-2 focus:ring-seal/40"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s === "ALL" ? "All statuses" : s.charAt(0) + s.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cards */}
      <div className="mt-6 flex flex-col gap-4">
        {filtered.length === 0 && (
          <p className="font-body text-sm text-ink-soft">No nominations match the current filter.</p>
        )}
        {filtered.map((n) => (
          <CandidateCard key={n.id} nomination={n} onRefresh={load} />
        ))}
      </div>
    </AppShell>
  );
}
