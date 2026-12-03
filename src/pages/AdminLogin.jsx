import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import Logo from "../components/illustrations/Logo";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const { data, error: loginError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (loginError || !data?.user) {
      setError(loginError?.message || "Login failed.");
      setLoading(false);
      return;
    }

    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (roleError || roleData?.role !== "admin") {
      await supabase.auth.signOut();
      setError("Access denied. This account does not have admin permissions.");
      setLoading(false);
      return;
    }

    navigate("/admin", { replace: true });
  }

  return (
    <main className="login-page">
      <Card as="section" className="login-card">
        <div className="login-brand">
          <div className="login-logo"><Logo size={36} /></div>
          <div>
            <strong>Admission Saathi</strong>
            <span>Administrator Portal</span>
          </div>
        </div>

        <div className="login-heading">
          <span className="page-eyebrow">SECURE ADMIN ACCESS</span>
          <h1>Admin Sign In</h1>
          <p>Sign in using your authorized administrator account.</p>
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          <label>
            Admin email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter admin email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter password"
              required
            />
          </label>

          <Button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? "Verifying..." : "Sign In to Admin →"}
          </Button>
        </form>

        {error && <p className="login-error">{error}</p>}

        <p className="login-note">
          Student? <Link to="/login">Go to Student Login</Link>
        </p>

        <p className="login-note">
          <Link to="/">Back to website</Link>
        </p>
      </Card>
    </main>
  );
}
