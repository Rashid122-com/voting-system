import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { getElection } from "../api/elections";
import { statusMeta } from "../lib/electionStatus";
import { formatDateTime } from "../lib/format";

export default function ElectionDetailPage() {
  const { id } = useParams();
  const [election, setElection] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getElection(id)
      .then(setElection)
      .catch(() => setError("This election isn't available."));
  }, [id]);

  if (error) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{error}</p>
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

  return (
    <AppShell>
      <Link to="/elections" className="font-body text-sm text-ink-soft hover:text-ink">
        ← All elections
      </Link>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{election.title}</h1>
          {election.description && (
            <p className="mt-2 font-body text-ink-soft">{election.description}</p>
          )}
        </div>
        <Badge tone={meta.tone}>{meta.label}</Badge>
      </div>

      <Card className="mt-6 p-6">
        <h2 className="font-display text-lg font-semibold text-ink">Positions on the ballot</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {election.positions?.map((p) => (
            <li key={p.id} className="flex items-center justify-between border-b border-line py-2 text-sm">
              <span className="font-body text-ink">{p.title}</span>
              {p.allowAbstain && <Badge tone="neutral">Abstain allowed</Badge>}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6 p-6 font-mono text-xs text-ink-soft">
        <p>Nomination window: {formatDateTime(election.nominationStart)} – {formatDateTime(election.nominationEnd)}</p>
        <p className="mt-1">Voting window: {formatDateTime(election.votingStart)} – {formatDateTime(election.votingEnd)}</p>
      </Card>

      <div className="mt-6">
        {election.status === "VOTING" && (
          <Link to={`/elections/${election.id}/ballot`}>
            <Button>Cast your vote</Button>
          </Link>
        )}
        {election.status === "PUBLISHED" && (
          <Link to={`/elections/${election.id}/results`}>
            <Button variant="secondary">View results</Button>
          </Link>
        )}
        {election.status === "NOMINATION" && (
          <div className="flex items-center gap-4">
            <Link to={`/elections/${election.id}/nominate`}>
              <Button variant="secondary">Apply as a candidate</Button>
            </Link>
            <p className="font-body text-sm text-ink-soft">
              Voting begins {formatDateTime(election.votingStart)}.
            </p>
          </div>
        )}
        {election.status === "CLOSED" && (
          <p className="font-body text-sm text-ink-soft">
            Voting has closed. Results will appear here once the election commission publishes them.
          </p>
        )}
      </div>
    </AppShell>
  );
}
