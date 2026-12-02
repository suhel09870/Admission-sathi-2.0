import { NavLink, useNavigate } from "react-router-dom";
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

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Admin logout error:", error);
      return;
    }

    navigate("/login", { replace: true });
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <strong>Admission Saathi</strong>
          <span>Admin Panel</span>
        </div>

        <nav className="admin-navigation">
          {adminLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === "/admin"}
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
