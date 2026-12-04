import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import Logo from "../components/illustrations/Logo";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        console.error("Login error:", loginError);
        setError(loginError.message);
        setLoading(false);
        return;
      }

      if (!data?.session) {
        setError("Login completed, but no session was created.");
        setLoading(false);
        return;
      }

      setSuccess("Login successful.");
      setLoggedIn(true);
    } catch (loginError) {
      console.error("Unexpected login error:", loginError);
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (loggedIn) {
    return <Navigate to="/dashboard" replace />;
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
          <span className="page-eyebrow">WELCOME BACK</span>

          <h1>Sign in to your account.</h1>

          <p>
            Continue your admission journey with Admission Saathi.
          </p>
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          <label>
            Email address

            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
              required
            />
          </label>

          <label>
            Password

            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              style={{
                background: "transparent",
                border: "none",
                color: "#087f45",
                cursor: "pointer",
                fontWeight: 600,
                padding: "8px 0",
              }}
            >
              {showPassword ? "Hide password" : "Show password"}
            </button>
          </label>

          <Button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? "Signing In..." : "Sign In →"}
          </Button>
        </form>

        <div
          style={{
            width: "100%",
            marginTop: "12px",
            marginBottom: "4px",
            textAlign: "right",
          }}
        >
          <Link
            to="/forgot-password"
            style={{
              display: "inline-block",
              color: "#111827",
              textDecoration: "underline",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: "600",
              pointerEvents: "auto",
            }}
          >
            Forgot your password?
          </Link>
        </div>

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

        <p className="login-note">
          Don't have an account?{" "}
          <Link
            to="/signup"
            style={{
              cursor: "pointer",
              pointerEvents: "auto",
              position: "relative",
              zIndex: 10,
            }}
          >
            Create an account
          </Link>
        </p>
      </Card>
    </main>
  );
}