import { useCallback, useEffect, useState } from "react";
import {
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { supabase } from "../../lib/supabase";

const adminLinks = [
  { label: "Dashboard", path: "/admin" },
  { label: "Colleges", path: "/admin/colleges" },
  { label: "Programs", path: "/admin/programs" },
  { label: "Scholarships", path: "/admin/scholarships" },
  { label: "Important Dates", path: "/admin/important-dates" },
];

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarState, setSidebarState] = useState({
    open: false,
    path: location.pathname,
  });

  const [adminProfile, setAdminProfile] = useState({
    name: "Admin",
    email: "",
    avatarUrl: "",
  });

  const sidebarOpen =
    sidebarState.open && sidebarState.path === location.pathname;

  const setSidebarOpen = useCallback((open) => {
    setSidebarState({
      open,
      path: location.pathname,
    });
  }, [location.pathname]);

  useEffect(() => {
    let isMounted = true;

    async function loadAdminProfile() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) return;

      const { data } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (!isMounted) return;

      setAdminProfile({
        name:
          data?.full_name?.trim() ||
          user.user_metadata?.full_name?.trim() ||
          "Admin",
        email: user.email || "",
        avatarUrl: data?.avatar_url || "",
      });
    }

    loadAdminProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [setSidebarOpen]);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Admin logout error:", error);
      return;
    }

    setSidebarOpen(false);
    navigate("/login", { replace: true });
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="admin-layout">
      <button
        type="button"
        className="admin-menu-toggle"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label={sidebarOpen ? "Close admin menu" : "Open admin menu"}
        aria-expanded={sidebarOpen}
        aria-controls="admin-sidebar"
      >
        {sidebarOpen ? "✕" : "☰"}
      </button>

      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          onClick={closeSidebar}
          aria-label="Close admin menu"
        />
      )}

      <aside
        id="admin-sidebar"
        className={`admin-sidebar${sidebarOpen ? " is-open" : ""}`}
        aria-hidden={!sidebarOpen}
      >
        <div className="admin-brand">
          <strong>Admission Saathi</strong>
          <span>Admin Panel</span>
        </div>

        <div className="admin-profile-card">
          <div className="admin-profile-avatar">
            {adminProfile.avatarUrl ? (
              <img
                src={adminProfile.avatarUrl}
                alt={`${adminProfile.name} profile`}
              />
            ) : (
              adminProfile.name.charAt(0).toUpperCase()
            )}
          </div>

          <div className="admin-profile-info">
            <strong>{adminProfile.name}</strong>
            <span>{adminProfile.email}</span>
            <span className="admin-role-badge">
              ADMINISTRATOR
            </span>
          </div>
        </div>

        <nav className="admin-navigation" aria-label="Admin navigation">
          {adminLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === "/admin"}
              onClick={closeSidebar}
              tabIndex={sidebarOpen ? 0 : -1}
              className={({ isActive }) =>
                isActive ? "admin-nav-link active" : "admin-nav-link"
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          className="admin-logout"
          onClick={handleLogout}
          tabIndex={sidebarOpen ? 0 : -1}
        >
          Logout
        </button>
      </aside>

      <main className="admin-main">
        {children}
      </main>
    </div>
  );
}
