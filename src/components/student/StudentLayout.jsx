import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Logo from "../illustrations/Logo";
import { supabase } from "../../lib/supabase";

const navigation = [
  { label: "Dashboard", path: "/dashboard", icon: "⌂" },
  { label: "Explore Colleges", path: "/colleges", icon: "▦" },
  { label: "Explore Courses", path: "/courses", icon: "▤" },
  { label: "Explore Exams", path: "/exams", icon: "✎" },
  { label: "Scholarships", path: "/scholarships", icon: "◇" },
  { label: "Compare Colleges", path: "/compare", icon: "⇄" },
  { label: "My Profile", path: "/profile", icon: "◎" },
  { label: "Saved Colleges", path: "/saved-colleges", icon: "♡" },
  { label: "My Applications", path: "/my-applications", icon: "▣" },
  { label: "Important Dates", path: "/important-dates", icon: "◷" },
];

export default function StudentLayout({ children }) {
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error);
      setLogoutError("Logout failed. Please try again.");
      setLoggingOut(false);
      return;
    }

    navigate("/login", { replace: true });
  }

  return (
    <div className="student-dashboard">
      <aside className="dashboard-sidebar">
        <Link
          to="/dashboard"
          className="dashboard-sidebar-brand"
          aria-label="Admission Saathi dashboard"
        >
          <span className="dashboard-brand-logo">
            <Logo size={34} />
          </span>
          <span className="dashboard-brand-copy">
            <strong>Admission Saathi</strong>
            <span>STUDENT PORTAL</span>
          </span>
        </Link>

        <div className="dashboard-nav-heading">WORKSPACE</div>

        <nav className="dashboard-nav" aria-label="Student navigation">
          {navigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/dashboard"}
              className={({ isActive }) =>
                `dashboard-nav-link${isActive ? " active" : ""}`
              }
            >
              <span className="dashboard-nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="dashboard-nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-help">
            <span>Need help?</span>
            <p>Your admission journey, organised in one place.</p>
          </div>

          {logoutError && (
            <p role="alert" className="dashboard-logout-error">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            className="dashboard-logout-button"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <span aria-hidden="true">↪</span>
            {loggingOut ? "Logging out..." : "Log out"}
          </button>

          <Link to="/" className="dashboard-home-link">
            ← Visit public website
          </Link>
        </div>
      </aside>

      <main className="dashboard-main">
        {children}
      </main>
    </div>
  );
}
