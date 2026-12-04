import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Card from "../components/common/Card";
import Logo from "../components/illustrations/Logo";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updated, setUpdated] = useState(false);
  const [recoveryStatus, setRecoveryStatus] = useState("checking");

  useEffect(() => {
    let active = true;
    let recoveryEventSeen = false;

    const recoveryParams = new URLSearchParams(window.location.search);
    const hasRecoveryMarker =
      recoveryParams.get("recovery") === "1" ||
      recoveryParams.get("type") === "recovery" ||
      window.location.hash.includes("type=recovery");

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        recoveryEventSeen = true;
        if (active) setRecoveryStatus("ready");
      }

      if (event === "SIGNED_OUT" && active) {
        setRecoveryStatus("invalid");
      }
    });

    async function checkRecoverySession() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!active) return;

        const isRecoverySession =
          Boolean(session) && (hasRecoveryMarker || recoveryEventSeen);

        setRecoveryStatus(isRecoverySession ? "ready" : "invalid");
      } catch (sessionError) {
        console.error("Recovery session check error:", sessionError);

        if (active) setRecoveryStatus("invalid");
      }
    }

    checkRecoverySession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleReset(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session) {
        setError("Your reset session has expired. Please request a new reset link.");
        setRecoveryStatus("invalid");
        return;
      }

      const { error: updateError } =
        await supabase.auth.updateUser({ password });

      if (updateError) {
        console.error("Password update error:", updateError);
        setError(updateError.message);
        return;
      }

      setSuccess("Password updated successfully.");
      setUpdated(true);
    } catch (updateError) {
      console.error("Unexpected password update error:", updateError);
      setError("Unable to update your password right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (updated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <main className="login-page">
      <Card as="section" className="login-card">
        <div className="login-brand">
          <div className="login-logo"><Logo size={36} /></div>

          <div>
            <strong>Admission Saathi</strong>
            <span>Your journey. Your future.</span>
          </div>
        </div>

        <div className="login-heading">
          <span className="page-eyebrow">ACCOUNT RECOVERY</span>

          <h1>Set a new password.</h1>

          <p>
            Create a new password for your Admission Saathi account.
          </p>
        </div>

        {recoveryStatus === "checking" && (
          <p className="login-note">Verifying your password reset link...</p>
        )}

        {recoveryStatus === "invalid" && (
          <div>
            <p className="login-error">
              This password reset link is invalid or has expired. Please request a new one.
            </p>
            <p className="login-note">
              <Link to="/forgot-password">Request a new reset link</Link>
            </p>
          </div>
        )}

        {recoveryStatus === "ready" && (
          <form className="login-form" onSubmit={handleReset}>
            <label>
              New password

              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter new password"
                minLength={6}
                required
              />
            </label>

            <label>
              Confirm password

              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm new password"
                minLength={6}
                required
              />
            </label>

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? "Updating..." : "Update Password →"}
            </button>
          </form>
        )}

        {error && (
          <p className="login-error">
            {error}
          </p>
        )}

        {success && (
          <p className="login-success">
            {success}
          </p>
        )}
      </Card>
    </main>
  );
}
