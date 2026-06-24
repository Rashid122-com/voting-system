import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import { listElections } from "../api/elections";
import { statusMeta } from "../lib/electionStatus";
import { formatDateTime } from "../lib/format";

export default function ElectionsListPage() {
  const [elections, setElections] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listElections()
      .then(setElections)
      .catch(() => setError("Couldn't load elections. Try refreshing."));
  }, []);

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-semibold text-ink">Elections</h1>
      <p className="mt-1 font-body text-sm text-ink-soft">
        Everything you're eligible for, and anything published.
      </p>

      {error && <p className="mt-6 font-body text-sm text-seal">{error}</p>}

      {elections && elections.length === 0 && (
        <Card className="mt-6 p-8 text-center">
          <p className="font-body text-ink-soft">
            Nothing here yet. Once an election commission opens nominations for something you're
            eligible for, it'll show up on this page.
          </p>
        </Card>
      )}

      <div className="mt-6 flex flex-col gap-4">
        {elections?.map((election) => {
          const meta = statusMeta(election.status);
          return (
            <Link key={election.id} to={`/elections/${election.id}`}>
              <Card className="p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-semibold text-ink">{election.title}</p>
                    {election.description && (
                      <p className="mt-1 font-body text-sm text-ink-soft">{election.description}</p>
                    )}
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>
                <p className="mt-4 font-mono text-xs text-ink-soft">
                  Voting window: {formatDateTime(election.votingStart)} – {formatDateTime(election.votingEnd)}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}
