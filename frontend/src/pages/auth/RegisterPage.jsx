import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import { registerRequest } from "../../api/auth";
import { getDepartments } from "../../api/users";
import { getFieldErrors, getErrorMessage } from "../../api/errors";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    universityEmail: "",
    password: "",
    fullName: "",
    departmentId: "",
    batchYear: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getDepartments()
      .then(setDepartments)
      .catch(() => setDepartments([]));
  }, []);

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      await registerRequest({
        universityEmail: form.universityEmail.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        departmentId: form.departmentId ? Number(form.departmentId) : undefined,
        batchYear: form.batchYear ? Number(form.batchYear) : undefined,
      });
      navigate("/verify", { state: { universityEmail: form.universityEmail.trim() } });
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Register to vote"
      subtitle="Use your university email — you'll verify it with a code on the next step."
    >
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            id="fullName"
            label="Full name"
            value={form.fullName}
            onChange={update("fullName")}
            error={fieldErrors.fullName}
            autoComplete="name"
            required
          />
          <Input
            id="universityEmail"
            label="University email"
            type="email"
            value={form.universityEmail}
            onChange={update("universityEmail")}
            error={fieldErrors.universityEmail}
            autoComplete="email"
            placeholder="you@university.edu.pk"
            required
          />
          <Input
            id="password"
            label="Password"
            type="password"
            value={form.password}
            onChange={update("password")}
            error={fieldErrors.password}
            autoComplete="new-password"
            minLength={8}
            required
          />
          <Select
            id="departmentId"
            label="Department (optional)"
            value={form.departmentId}
            onChange={update("departmentId")}
            error={fieldErrors.departmentId}
          >
            <option value="">Select a department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Input
            id="batchYear"
            label="Batch year (optional)"
            type="number"
            min="1990"
            max="2100"
            value={form.batchYear}
            onChange={update("batchYear")}
            error={fieldErrors.batchYear}
            placeholder="2026"
          />

          {formError && <p className="font-body text-sm text-seal">{formError}</p>}

          <Button type="submit" disabled={submitting} className="mt-2">
            {submitting ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center font-body text-sm text-ink-soft">
        Already verified?{" "}
        <Link to="/login" className="font-medium text-ink underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
