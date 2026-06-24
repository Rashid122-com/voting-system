import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Select from "../components/ui/Select";
import Textarea from "../components/ui/Textarea";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import { getElection } from "../api/elections";
import { applyForNomination, getMyNominations, uploadCandidatePhoto } from "../api/nominations";
import { getErrorMessage } from "../api/errors";
import { nominationStatusMeta } from "../lib/nominationStatus";

export default function NominatePage() {
  const { id } = useParams();

  const [election, setElection] = useState(null);
  const [myNominations, setMyNominations] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [positionId, setPositionId] = useState("");
  const [manifesto, setManifesto] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([getElection(id), getMyNominations(id)])
      .then(([electionData, nominations]) => {
        setElection(electionData);
        setMyNominations(nominations);
      })
      .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load this election.")));
  }, [id]);

  async function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError("");
    setPhotoPreview(URL.createObjectURL(file));
    setUploadingPhoto(true);
    try {
      const { photoUrl: uploadedUrl } = await uploadCandidatePhoto(file);
      setPhotoUrl(uploadedUrl);
    } catch (err) {
      setPhotoError(getErrorMessage(err, "Couldn't upload that photo."));
      setPhotoPreview("");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");
    setSuccessMessage("");
    setSubmitting(true);

    try {
      await applyForNomination(id, {
        positionId: Number(positionId),
        manifesto: manifesto.trim() || undefined,
        photoUrl: photoUrl || undefined,
      });
      const refreshed = await getMyNominations(id);
      setMyNominations(refreshed);
      setSuccessMessage("Application submitted. The election commission will review it.");
      setPositionId("");
      setManifesto("");
      setPhotoUrl("");
      setPhotoPreview("");
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{loadError}</p>
      </AppShell>
    );
  }

  if (!election || !myNominations) {
    return (
      <AppShell>
        <p className="font-body text-sm text-ink-soft">Loading…</p>
      </AppShell>
    );
  }

  const appliedPositionIds = new Set(myNominations.map((n) => n.positionId));
  const availablePositions = (election.positions || []).filter((p) => !appliedPositionIds.has(p.id));
  const nominationsOpen = election.status === "NOMINATION";

  return (
    <AppShell>
      <Link to={`/elections/${id}`} className="font-body text-sm text-ink-soft hover:text-ink">
        ← Back to election
      </Link>

      <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
        Apply as a candidate — {election.title}
      </h1>

      {myNominations.length > 0 && (
        <Card className="mt-6 p-6">
          <h2 className="font-display text-lg font-semibold text-ink">Your applications</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {myNominations.map((n) => {
              const meta = nominationStatusMeta(n.status);
              return (
                <li key={n.id} className="flex items-start justify-between gap-4 border-b border-line py-2">
                  <div>
                    <p className="font-body text-ink">{n.position.title}</p>
                    {n.status === "REJECTED" && n.rejectionReason && (
                      <p className="mt-1 font-body text-sm text-ink-soft">Reason: {n.rejectionReason}</p>
                    )}
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {!nominationsOpen && (
        <p className="mt-6 font-body text-sm text-ink-soft">
          Nominations aren't currently open for this election.
        </p>
      )}

      {nominationsOpen && availablePositions.length === 0 && (
        <p className="mt-6 font-body text-sm text-ink-soft">
          You've applied for every position on this ballot.
        </p>
      )}

      {nominationsOpen && availablePositions.length > 0 && (
        <Card className="mt-6 p-6">
          <h2 className="font-display text-lg font-semibold text-ink">New application</h2>
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
            <Select
              id="positionId"
              label="Position"
              value={positionId}
              onChange={(e) => setPositionId(e.target.value)}
              required
            >
              <option value="">Select a position</option>
              {availablePositions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>

            <Textarea
              id="manifesto"
              label="Manifesto (optional)"
              rows={5}
              maxLength={3000}
              value={manifesto}
              onChange={(e) => setManifesto(e.target.value)}
              placeholder="What you'd do if elected…"
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="photo" className="font-body text-sm font-medium text-ink">
                Photo (optional, JPEG/PNG/WEBP, up to 5MB)
              </label>
              <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} />
              {uploadingPhoto && <p className="font-body text-sm text-ink-soft">Uploading…</p>}
              {photoError && <p className="font-body text-sm text-seal">{photoError}</p>}
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Candidate photo preview"
                  className="mt-2 h-24 w-24 rounded-sm border border-line object-cover"
                />
              )}
            </div>

            {submitError && <p className="font-body text-sm text-seal">{submitError}</p>}
            {successMessage && <p className="font-body text-sm text-verified">{successMessage}</p>}

            <Button type="submit" disabled={!positionId || uploadingPhoto || submitting} className="self-start">
              {submitting ? "Submitting…" : "Submit application"}
            </Button>
          </form>
        </Card>
      )}
    </AppShell>
  );
}
