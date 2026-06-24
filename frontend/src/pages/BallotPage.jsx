import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Seal from "../components/ui/Seal";
import { getBallot, castVote } from "../api/vote";
import { getErrorMessage } from "../api/errors";

export default function BallotPage() {
  const { id } = useParams();

  const [positions, setPositions] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [selections, setSelections] = useState({}); // positionId -> candidateNominationId | null (abstain)
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    getBallot(id)
      .then(setPositions)
      .catch((err) => setLoadError(getErrorMessage(err, "This ballot isn't available right now.")));
  }, [id]);

  function choose(positionId, candidateNominationId) {
    setSelections((s) => ({ ...s, [positionId]: candidateNominationId }));
  }

  const allAnswered = positions && positions.every((p) => Object.prototype.hasOwnProperty.call(selections, p.id));

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    try {
      const payload = positions.map((p) => ({
        positionId: p.id,
        candidateNominationId: selections[p.id],
      }));
      await castVote(id, payload);
      setConfirmed(true);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <p className="font-body text-ink">{loadError}</p>
          <Link to={`/elections/${id}`} className="mt-4 inline-block font-body text-sm text-ink-soft underline">
            Back to election
          </Link>
        </Card>
      </AppShell>
    );
  }

  if (confirmed) {
    return (
      <AppShell>
        <Card stub className="flex flex-col items-center gap-4 p-10 text-center">
          <Seal label="Recorded" />
          <h1 className="font-display text-xl font-semibold text-ink">Your vote has been recorded</h1>
          <p className="max-w-sm font-body text-sm text-ink-soft">
            It's stored completely separately from your identity — there's no record anywhere of how you
            voted, only that you did. You can't change it or vote again in this election.
          </p>
          <Link to={`/elections/${id}`}>
            <Button variant="secondary" className="mt-2">
              Back to election
            </Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  if (!positions) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading ballot…</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-semibold text-ink">Cast your vote</h1>
      <p className="mt-1 font-body text-sm text-ink-soft">
        Choose one option for every position. Once submitted, this can't be changed.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-6">
        {positions.map((position) => (
          <Card key={position.id} stub className="p-6">
            <h2 className="font-display text-lg font-semibold text-ink">{position.title}</h2>
            <div className="mt-4 flex flex-col gap-3">
              {position.candidates.map((candidate) => (
                <label
                  key={candidate.nominationId}
                  className="flex cursor-pointer items-start gap-3 rounded-sm border border-line p-3 hover:border-ink-soft"
                >
                  <input
                    type="radio"
                    name={`position-${position.id}`}
                    className="mt-1 accent-seal"
                    checked={selections[position.id] === candidate.nominationId}
                    onChange={() => choose(position.id, candidate.nominationId)}
                  />
                  <span>
                    <span className="block font-body font-medium text-ink">{candidate.fullName}</span>
                    {candidate.manifesto && (
                      <span className="mt-0.5 block font-body text-sm text-ink-soft">
                        {candidate.manifesto}
                      </span>
                    )}
                  </span>
                </label>
              ))}

              {position.allowAbstain && (
                <label className="flex cursor-pointer items-center gap-3 rounded-sm border border-line p-3 hover:border-ink-soft">
                  <input
                    type="radio"
                    name={`position-${position.id}`}
                    className="accent-seal"
                    checked={selections[position.id] === null}
                    onChange={() => choose(position.id, null)}
                  />
                  <span className="font-body text-ink-soft">Abstain</span>
                </label>
              )}
            </div>
          </Card>
        ))}

        {submitError && <p className="font-body text-sm text-seal">{submitError}</p>}

        <Button type="submit" disabled={!allAnswered || submitting} className="self-start">
          {submitting ? "Recording your vote…" : "Submit ballot"}
        </Button>
      </form>
    </AppShell>
  );
}
