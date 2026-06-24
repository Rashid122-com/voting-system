import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Button from "../../components/ui/Button";
import { getElection } from "../../api/elections";
import { createElection, updateElection } from "../../api/admin";
import { getErrorMessage } from "../../api/errors";

/**
 * Converts a JS Date / ISO string to the "datetime-local" input value format:
 * YYYY-MM-DDTHH:MM (without seconds / timezone suffix).
 */
function toInputDatetime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

function parseCommaSeparatedInts(str) {
  return str
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
}

export default function AdminElectionFormPage() {
  const { id } = useParams(); // present on edit, absent on create
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [nominationStart, setNominationStart] = useState("");
  const [nominationEnd, setNominationEnd] = useState("");
  const [votingStart, setVotingStart] = useState("");
  const [votingEnd, setVotingEnd] = useState("");
  const [departmentIds, setDepartmentIds] = useState(""); // comma-separated
  const [batchYears, setBatchYears] = useState(""); // comma-separated

  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    getElection(id)
      .then((e) => {
        setTitle(e.title);
        setDescription(e.description || "");
        setNominationStart(toInputDatetime(e.nominationStart));
        setNominationEnd(toInputDatetime(e.nominationEnd));
        setVotingStart(toInputDatetime(e.votingStart));
        setVotingEnd(toInputDatetime(e.votingEnd));
        const crit = e.eligibilityCriteria || {};
        setDepartmentIds((crit.departmentIds || []).join(", "));
        setBatchYears((crit.batchYears || []).join(", "));
      })
      .catch((err) => setLoadError(getErrorMessage(err, "Couldn't load election.")));
  }, [id, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaveError("");
    setSaving(true);

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      nominationStart: new Date(nominationStart).toISOString(),
      nominationEnd: new Date(nominationEnd).toISOString(),
      votingStart: new Date(votingStart).toISOString(),
      votingEnd: new Date(votingEnd).toISOString(),
      eligibilityCriteria: {
        ...(departmentIds.trim() && { departmentIds: parseCommaSeparatedInts(departmentIds) }),
        ...(batchYears.trim() && { batchYears: parseCommaSeparatedInts(batchYears) }),
      },
    };

    try {
      if (isEdit) {
        await updateElection(id, payload);
        navigate(`/admin/elections/${id}`);
      } else {
        const created = await createElection(payload);
        navigate(`/admin/elections/${created.id}`);
      }
    } catch (err) {
      setSaveError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loadError) {
    return (
      <AppShell>
        <p className="font-body text-sm text-seal">{loadError}</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Link
        to={isEdit ? `/admin/elections/${id}` : "/admin"}
        className="font-body text-sm text-ink-soft hover:text-ink"
      >
        ← Back
      </Link>

      <h1 className="mt-4 font-display text-2xl font-semibold text-ink">
        {isEdit ? "Edit election" : "New election"}
      </h1>

      <Card className="mt-6 p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Input
            id="title"
            label="Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. SRC General Elections 2025–26"
          />

          <Textarea
            id="description"
            label="Description (optional)"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <fieldset className="flex flex-col gap-4 rounded-sm border border-line p-4">
            <legend className="px-1 font-body text-sm font-medium text-ink">Nomination window</legend>
            <div className="grid grid-cols-2 gap-4">
              <Input
                id="nominationStart"
                label="Opens"
                type="datetime-local"
                required
                value={nominationStart}
                onChange={(e) => setNominationStart(e.target.value)}
              />
              <Input
                id="nominationEnd"
                label="Closes"
                type="datetime-local"
                required
                value={nominationEnd}
                onChange={(e) => setNominationEnd(e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-4 rounded-sm border border-line p-4">
            <legend className="px-1 font-body text-sm font-medium text-ink">Voting window</legend>
            <div className="grid grid-cols-2 gap-4">
              <Input
                id="votingStart"
                label="Opens"
                type="datetime-local"
                required
                value={votingStart}
                onChange={(e) => setVotingStart(e.target.value)}
              />
              <Input
                id="votingEnd"
                label="Closes"
                type="datetime-local"
                required
                value={votingEnd}
                onChange={(e) => setVotingEnd(e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-4 rounded-sm border border-line p-4">
            <legend className="px-1 font-body text-sm font-medium text-ink">
              Eligibility criteria (leave blank for all users)
            </legend>
            <Input
              id="departmentIds"
              label="Department IDs (comma-separated)"
              value={departmentIds}
              onChange={(e) => setDepartmentIds(e.target.value)}
              placeholder="e.g. 1, 3, 7"
            />
            <Input
              id="batchYears"
              label="Batch years (comma-separated)"
              value={batchYears}
              onChange={(e) => setBatchYears(e.target.value)}
              placeholder="e.g. 2022, 2023, 2024"
            />
          </fieldset>

          {saveError && <p className="font-body text-sm text-seal">{saveError}</p>}

          <div className="flex gap-3">
            <Button id="btn-save-election" type="submit" disabled={saving}>
              {saving ? "Saving…" : isEdit ? "Save changes" : "Create election"}
            </Button>
            <Button
              id="btn-cancel-election-form"
              type="button"
              variant="ghost"
              onClick={() => navigate(isEdit ? `/admin/elections/${id}` : "/admin")}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </AppShell>
  );
}
