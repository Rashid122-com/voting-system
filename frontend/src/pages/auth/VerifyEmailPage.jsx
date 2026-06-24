import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { verifyRequest, resendVerificationRequest } from "../../api/auth";
import { getFieldErrors, getErrorMessage } from "../../api/errors";

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [universityEmail, setUniversityEmail] = useState(location.state?.universityEmail || "");
  const [otp, setOtp] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [resendMessage, setResendMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      await verifyRequest({ universityEmail: universityEmail.trim(), otp: otp.trim() });
      navigate("/login", { state: { justVerified: true } });
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setResendMessage("");
    setFormError("");
    setResending(true);
    try {
      await resendVerificationRequest({ universityEmail: universityEmail.trim() });
      setResendMessage("A new code has been sent, if that address is registered.");
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Enter the 6-digit code sent to your university inbox. It expires in 15 minutes."
    >
      <Card className="p-6">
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
            id="otp"
            label="Verification code"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            error={fieldErrors.otp}
            inputMode="numeric"
            placeholder="123456"
            className="font-mono text-lg tracking-[0.3em]"
            required
          />

          {formError && <p className="font-body text-sm text-seal">{formError}</p>}
          {resendMessage && <p className="font-body text-sm text-verified">{resendMessage}</p>}

          <Button type="submit" disabled={submitting} className="mt-2">
            {submitting ? "Verifying…" : "Verify and continue"}
          </Button>
          <Button type="button" variant="ghost" disabled={resending} onClick={handleResend}>
            {resending ? "Sending…" : "Resend code"}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center font-body text-sm text-ink-soft">
        Wrong email?{" "}
        <Link to="/register" className="font-medium text-ink underline-offset-4 hover:underline">
          Go back to registration
        </Link>
      </p>
    </AuthLayout>
  );
}
