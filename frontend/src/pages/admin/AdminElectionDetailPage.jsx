import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { getElection } from "../../api/elections";
import {
  createPosition,
  updatePosition,
  transitionStatus,
  tallyElection,
  requestPublishCode,
  publishResults,
  deleteElection,
} from "../../api/admin";
import { getErrorMessage } from "../../api/errors";
import { statusMeta } from "../../lib/electionStatus";
import { formatDateTime } from "../../lib/format";

// ──────────────────────────────────────────────
// Allowed forward transitions (backend enforces these too, this just drives
// the button label + what we show)
// ──────────────────────────────────────────────
const TRANSITIONS = {
  DRAFT: { next: "NOMINATION", label: "Open nominations" },
  NOMINATION: { next: "VOTING", label: "Open voting" },
  VOTING: { next: "CLOSED", label: "Close voting" },
};

// ──────────────────────────────────────────────
// Inline position row
// ──────────────────────────────────────────────
function PositionRow({ position, canEdit, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(position.title);
  const [displayOrder, setDisplayOrder] = useState(String(position.displayOrder));
  const [allowAbstain, setAllowAbstain] = useState(position.allowAbstain);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function handleSave() {
    setSaving(true);
    setErr("");
    try {
      await updatePosition(position.id, {
        title: title.trim(),
        displayOrder: Number(displayOrder),
        allowAbstain,
      });
      setEditing(false);
      onSaved();
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
        <div>
          <p className="font-body text-sm font-medium text-ink">{position.title}</p>
          <p className="font-body text-xs text-ink-soft">
            Order {position.displayOrder} · {position.allowAbstain ? "abstain allowed" : "no abstain"}
          </p>
        </div>
        {canEdit && (
          <Button id={`btn-edit-pos-${position.id}`} variant="ghost" className="text-xs" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )}
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 border-b border-line py-3 last:border-0">
      <Input id={`pos-title-${position.id}`} label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="flex gap-4">
        <Input
          id={`pos-order-${position.id}`}
          label="Display order"
          type="number"
          value={displayOrder}
          onChange={(e) => setDisplayOrder(e.target.value)}
          className="w-28"
        />
        <label className="flex items-center gap-2 self-end pb-2 font-body text-sm text-ink">
          <input
            type="checkbox"
            checked={allowAbstain}
            onChange={(e) => setAllowAbstain(e.target.checked)}
            className="accent-seal"
          />
          Allow abstain
        </label>
      </div>
      {err && <p className="font-body text-xs text-seal">{err}</p>}
      <div className="flex gap-2">
        <Button id={`btn-save-pos-${position.id}`} variant="secondary" className="text-xs px-3 py-1.5" disabled={saving} onClick={handleSave}>
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button id={`btn-cancel-pos-${position.id}`} variant="ghost" className="text-xs" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    </li>
  );
}

// ──────────────────────────────────────────────
// Two-step publish widget
// ──────────────────────────────────────────────
function PublishWidget({ electionId, onPublished }) {
  const [step, setStep] = useState("idle"); // idle | sent | confirming | done
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleRequestCode() {
    setBusy(true);
    setErr("");
    try {
      await requestPublishCode(electionId);
      setStep("sent");
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    setBusy(true);
    setErr("");
    try {
      await publishResults(electionId, code);
      setStep("done");
      onPublished();
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return <p className="font-body text-sm text-verified">Results published successfully.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="font-body text-sm text-ink-soft">
        Publishing sends the results to all voters and makes them publicly viewable. This cannot be undone.
      </p>
      {step === "idle" && (
        <Button
          id="btn-request-publish-code"
          variant="danger"
          className="self-start"
          disabled={busy}
          onClick={handleRequestCode}
        >
          {busy ? "Sending code…" : "Request publish confirmation code"}
        </Button>
      )}
      {step === "sent" && (
        <div className="flex flex-col gap-3 max-w-xs">
          <p className="font-body text-sm text-ink-soft">
            A 6-digit code was sent to your university email. Enter it below to confirm.
          </p>
          <Input
            id="publish-code"
            label="Confirmation code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={6}
            placeholder="123456"
          />
          <div className="flex gap-2">
            <Button
              id="btn-confirm-publish"
              variant="danger"
              disabled={busy || code.length < 6}
              onClick={handleConfirm}
            >
              {busy ? "Publishing…" : "Publish results"}
            </Button>
            <Button id="btn-cancel-publish" variant="ghost" onClick={() => setStep("idle")}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {err && <p className="font-body text-sm text-seal">{err}</p>}
    </div>
  );
}

// ──────────────────────────────────────────────
// Main page
// ──────────────────────────────────────────────
export default function AdminElectionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [election, setElection] = useState(null);
  const [loadError, setLoadError] = useState("");

  // Position add form
  const [posTitle, setPosTitle] = useState("");
  const [posOrder, setPosOrder] = useState("0");
  const [posAbstain, setPosAbstain] = useState(false);
  const [addingPos, setAddingPos] = useState(false);
  const [posError, setPosError] = useState("");
  const [showAddPos, setShowAddPos] = useState(false);

  // Transition
  const [transitioning, setTransitioning] = useState(false);
  const [transitionError, setTransitionError] = useState("");

  // Tally
  const [tallying, setTallying] = useState(false);
  const [tallyError, setTallyError] = useState("");
  const [tallyDone, setTallyDone] = useState(false);

  // Delete
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const reload = useCallback(() => {
    getElection(id)
      .then(setElection)
      .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load election.")));
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function handleAddPosition(e) {
    e.preventDefault();
    setAddingPos(true);
    setPosError("");
    try {
      await createPosition(id, {
        title: posTitle.trim(),
        displayOrder: Number(posOrder),
        allowAbstain: posAbstain,
      });
      setPosTitle("");
      setPosOrder("0");
      setPosAbstain(false);
      setShowAddPos(false);
      reload();
    } catch (err) {
      setPosError(getErrorMessage(err));
    } finally {
      setAddingPos(false);
    }
  }

  async function handleTransition(next) {
    setTransitioning(true);
    setTransitionError("");
    try {
      await transitionStatus(id, next);
      reload();
    } catch (err) {
      setTransitionError(getErrorMessage(err));
    } finally {
      setTransitioning(false);
    }
  }

  async function handleTally() {
    setTallying(true);
    setTallyError("");
    try {
      await tallyElection(id);
      setTallyDone(true);
    } catch (err) {
      setTallyError(getErrorMessage(err));
    } finally {
      setTallying(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this election? This cannot be undone.")) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteElection(id);
      navigate("/admin");
    } catch (err) {
      setDeleteError(getErrorMessage(err));
      setDeleting(false);
    }
  }

  if (loadError) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{loadError}</p>
      </AppShell>
    );
  }

  if (!election) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading…</p>
      </AppShell>
    );
  }

  const meta = statusMeta(election.status);
  const transition = TRANSITIONS[election.status];
  const canEditPositions = election.status === "DRAFT" || election.status === "NOMINATION";

  return (
    <AppShell>
      <Link to="/admin" className="font-body text-sm text-ink-soft hover:text-ink">
        ← Admin dashboard
      </Link>

      {/* Header */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-semibold text-ink">{election.title}</h1>
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </div>
          {election.description && (
            <p className="mt-1 font-body text-sm text-ink-soft max-w-xl">{election.description}</p>
          )}
        </div>
        {election.status === "DRAFT" && (
          <Link to={`/admin/elections/${id}/edit`}>
            <Button id="btn-edit-election" variant="secondary">
              Edit details
            </Button>
          </Link>
        )}
      </div>

      {/* Date summary */}
      <Card className="mt-4 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        {[
          ["Nominations open", election.nominationStart],
          ["Nominations close", election.nominationEnd],
          ["Voting opens", election.votingStart],
          ["Voting closes", election.votingEnd],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="font-body text-xs text-ink-soft">{label}</p>
            <p className="font-body text-sm text-ink">{formatDateTime(val)}</p>
          </div>
        ))}
      </Card>

      {/* Positions */}
      <Card className="mt-6 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-ink">Positions</h2>
          {canEditPositions && !showAddPos && (
            <Button
              id="btn-show-add-position"
              variant="secondary"
              className="text-xs px-3 py-1.5"
              onClick={() => setShowAddPos(true)}
            >
              + Add position
            </Button>
          )}
        </div>

        {showAddPos && (
          <form onSubmit={handleAddPosition} className="mt-4 flex flex-col gap-3 border-b border-line pb-4">
            <Input id="new-pos-title" label="Title" required value={posTitle} onChange={(e) => setPosTitle(e.target.value)} />
            <div className="flex gap-4">
              <Input
                id="new-pos-order"
                label="Display order"
                type="number"
                value={posOrder}
                onChange={(e) => setPosOrder(e.target.value)}
                className="w-28"
              />
              <label className="flex items-center gap-2 self-end pb-2 font-body text-sm text-ink">
                <input
                  type="checkbox"
                  checked={posAbstain}
                  onChange={(e) => setPosAbstain(e.target.checked)}
                  className="accent-seal"
                />
                Allow abstain
              </label>
            </div>
            {posError && <p className="font-body text-xs text-seal">{posError}</p>}
            <div className="flex gap-2">
              <Button id="btn-add-position-submit" type="submit" variant="secondary" className="text-xs px-3 py-1.5" disabled={addingPos}>
                {addingPos ? "Adding…" : "Add position"}
              </Button>
              <Button id="btn-cancel-add-pos" type="button" variant="ghost" className="text-xs" onClick={() => setShowAddPos(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}

        <ul className="mt-2">
          {(election.positions || []).length === 0 && (
            <p className="font-body text-sm text-ink-soft py-2">No positions yet.</p>
          )}
          {(election.positions || [])
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((p) => (
              <PositionRow key={p.id} position={p} canEdit={canEditPositions} onSaved={reload} />
            ))}
        </ul>
      </Card>

      {/* Status transitions */}
      {transition && (
        <Card className="mt-6 p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Lifecycle</h2>
          <p className="mt-1 font-body text-sm text-ink-soft">
            Move this election to the next stage. The backend enforces ordering — this is irreversible.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Button
              id={`btn-transition-${transition.next}`}
              variant="danger"
              disabled={transitioning}
              onClick={() => handleTransition(transition.next)}
            >
              {transitioning ? "Moving…" : transition.label}
            </Button>
            {transitionError && (
              <p className="font-body text-sm text-seal">{transitionError}</p>
            )}
          </div>
        </Card>
      )}

      {/* Nominations link */}
      <Card className="mt-6 p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Nominations</h2>
        <p className="mt-1 font-body text-sm text-ink-soft">
          Review, approve, or reject candidate applications.
        </p>
        <Link to={`/admin/elections/${id}/nominations`} className="mt-3 inline-block">
          <Button id="btn-go-nominations" variant="secondary">
            Open nomination review →
          </Button>
        </Link>
      </Card>

      {/* Tally */}
      {election.status === "CLOSED" && (
        <Card className="mt-6 p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Tally votes</h2>
          <p className="mt-1 font-body text-sm text-ink-soft">
            Counts all cast votes and stores the per-candidate totals with a verification hash. Safe to run multiple
            times — each run replaces the previous tally.
          </p>
          <div className="mt-4 flex items-center gap-3">
            {tallyDone ? (
              <p className="font-body text-sm text-verified">Tally complete. Proceed to publish.</p>
            ) : (
              <Button
                id="btn-tally"
                variant="danger"
                disabled={tallying}
                onClick={handleTally}
              >
                {tallying ? "Tallying…" : "Run tally"}
              </Button>
            )}
            {tallyError && <p className="font-body text-sm text-seal">{tallyError}</p>}
          </div>
        </Card>
      )}

      {/* Publish */}
      {(election.status === "CLOSED" || election.status === "PUBLISHED") && (
        <Card className="mt-6 p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Publish results</h2>
          {election.status === "PUBLISHED" ? (
            <p className="mt-1 font-body text-sm text-verified">Results are published.</p>
          ) : (
            <div className="mt-3">
              <PublishWidget electionId={id} onPublished={reload} />
            </div>
          )}
        </Card>
      )}

      {/* Danger zone */}
      {election.status === "DRAFT" && (
        <Card className="mt-6 border border-seal/30 p-6">
          <h2 className="font-display text-lg font-semibold text-seal">Danger zone</h2>
          <p className="mt-1 font-body text-sm text-ink-soft">
            Deleting a DRAFT election is permanent. Once nominations are open this option disappears.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Button
              id="btn-delete-election"
              variant="danger"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Deleting…" : "Delete election"}
            </Button>
            {deleteError && <p className="font-body text-sm text-seal">{deleteError}</p>}
          </div>
        </Card>
      )}
    </AppShell>
  );
}
