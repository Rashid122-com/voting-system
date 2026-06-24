import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import { getResults } from "../api/results";
import { getErrorMessage } from "../api/errors";

export default function ResultsPage() {
  const { id } = useParams();
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getResults(id)
      .then(setResults)
      .catch((err) => setError(getErrorMessage(err, "Results aren't available.")));
  }, [id]);

  if (error) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{error}</p>
      </AppShell>
    );
  }

  if (!results) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading results…</p>
      </AppShell>
    );
  }

  const byPosition = results.reduce((acc, row) => {
    (acc[row.positionTitle] ??= []).push(row);
    return acc;
  }, {});

  const tallyHash = results[0]?.tallyHash;

  return (
    <AppShell>
      <Link to={`/elections/${id}`} className="font-body text-sm text-ink-soft hover:text-ink">
        ← Back to election
      </Link>

      <h1 className="mt-4 font-display text-2xl font-semibold text-ink">Results</h1>

      <div className="mt-6 flex flex-col gap-6">
        {Object.entries(byPosition).map(([positionTitle, rows]) => {
          const maxVotes = Math.max(...rows.map((r) => r.voteCount), 1);
          return (
            <Card key={positionTitle} className="p-6">
              <h2 className="font-display text-lg font-semibold text-ink">{positionTitle}</h2>
              <div className="mt-4 flex flex-col gap-3">
                {rows.map((row) => (
                  <div key={`${row.candidateNominationId}`}>
                    <div className="flex items-center justify-between font-body text-sm text-ink">
                      <span>{row.candidateName}</span>
                      <span className="font-mono">{row.voteCount}</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-paper-dim">
                      <div
                        className="h-full bg-seal"
                        style={{ width: `${(row.voteCount / maxVotes) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      {tallyHash && (
        <p className="mt-8 break-all font-mono text-xs text-ink-soft">
          Tally hash (for verifying these numbers haven't been altered since they were counted):
          <br />
          {tallyHash}
        </p>
      )}
    </AppShell>
  );
}
