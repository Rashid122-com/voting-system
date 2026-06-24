import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { useAuth } from "../../context/AuthContext";
import { getFieldErrors, getErrorMessage } from "../../api/errors";

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [universityEmail, setUniversityEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      await login(universityEmail.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err, "Incorrect email or password."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Log in" subtitle="Use the university email and password you registered with.">
      <Card className="p-6">
        {location.state?.justVerified && (
          <p className="mb-4 rounded-sm bg-verified-soft px-3 py-2 font-body text-sm text-verified">
            Email verified. You can log in now.
          </p>
        )}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            id="universityEmail"
            label="University email"
            type="email"
            value={universityEmail}
            onChange={(e) => setUniversityEmail(e.target.value)}
            error={fieldErrors.universityEmail}
            autoComplete="email"
            required
          />
          <Input
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            autoComplete="current-password"
            required
          />

          {formError && <p className="font-body text-sm text-seal">{formError}</p>}

          <Button type="submit" disabled={submitting} className="mt-2">
            {submitting ? "Logging in…" : "Log in"}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center font-body text-sm text-ink-soft">
        New here?{" "}
        <Link to="/register" className="font-medium text-ink underline-offset-4 hover:underline">
          Register with your university email
        </Link>
      </p>
    </AuthLayout>
  );
}
