import { useCallback, useEffect, useState } from "react";
import {
  Link,
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";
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
  const location = useLocation();

  const [sidebarState, setSidebarState] = useState({
    open: false,
    path: location.pathname,
  });
  const sidebarOpen =
    sidebarState.open && sidebarState.path === location.pathname;

  const setSidebarOpen = useCallback((open) => {
    setSidebarState({
      open,
      path: location.pathname,
    });
  }, [location.pathname]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const unreadCount = notifications.filter((item) => !item.is_read).length;

  useEffect(() => {
    let cancelled = false;
    async function loadNotifications() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user || cancelled) return;
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, is_read, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) {
        console.error("Notification loading error:", error);
        return;
      }
      if (!cancelled) setNotifications(data || []);
    }
    loadNotifications();
    return () => { cancelled = true; };
  }, []);

  async function markNotificationRead(id) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);
    if (error) {
      console.error("Mark notification read error:", error);
      return;
    }
    setNotifications((items) =>
      items.map((item) => item.id === id ? { ...item, is_read: true } : item)
    );
  }

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        setNotificationsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [setSidebarOpen]);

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

    setSidebarOpen(false);
    navigate("/login", { replace: true });
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="student-dashboard">
      <button
        type="button"
        className="dashboard-menu-toggle"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={sidebarOpen}
        aria-controls="student-sidebar"
      >
        {sidebarOpen ? "✕" : "☰"}
      </button>

      <button
        type="button"
        className="dashboard-notification-toggle"
        onClick={() => setNotificationsOpen((open) => !open)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={notificationsOpen}
        aria-controls="student-notification-drawer"
      >
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none"
          stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
          strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && (
          <span className="dashboard-notification-count">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {sidebarOpen && (
        <button
          type="button"
          className="dashboard-sidebar-backdrop"
          onClick={closeSidebar}
          aria-label="Close navigation menu"
        />
      )}

      <aside
        id="student-sidebar"
        className={`dashboard-sidebar${sidebarOpen ? " is-open" : ""}`}
        aria-hidden={!sidebarOpen}
      >
        <Link
          to="/dashboard"
          className="dashboard-sidebar-brand"
          aria-label="Admission Saathi dashboard"
          onClick={closeSidebar}
          tabIndex={sidebarOpen ? 0 : -1}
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
              onClick={closeSidebar}
              tabIndex={sidebarOpen ? 0 : -1}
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

          <Link
            to="/"
            className="dashboard-home-link"
            onClick={closeSidebar}
            tabIndex={sidebarOpen ? 0 : -1}
          >
            ← Visit public website
          </Link>
        </div>
      </aside>

      {notificationsOpen && (
        <button type="button" className="dashboard-notification-backdrop"
          onClick={() => setNotificationsOpen(false)} aria-label="Close notifications" />
      )}

      <aside id="student-notification-drawer"
        className={`dashboard-notification-drawer${notificationsOpen ? " is-open" : ""}`}
        aria-hidden={!notificationsOpen} aria-label="Notifications">
        <div className="dashboard-notification-header">
          <div>
            <span className="dashboard-notification-eyebrow">STUDENT UPDATES</span>
            <h2>Notifications</h2>
            <p>{unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}` : "You're all caught up"}</p>
          </div>
          <button type="button" className="dashboard-notification-close"
            onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"
            tabIndex={notificationsOpen ? 0 : -1}>×</button>
        </div>
        <div className="dashboard-notification-list">
          {notifications.length === 0 ? (
            <div className="dashboard-notification-empty">
              <span aria-hidden="true">♧</span>
              <strong>No notifications yet</strong>
              <p>Application updates will appear here.</p>
            </div>
          ) : notifications.map((item) => (
            <article key={item.id}
              className={`dashboard-notification-item${item.is_read ? " is-read" : " is-unread"}`}>
              <div className="dashboard-notification-item-top">
                <strong>{item.title || "Admission update"}</strong>
                {!item.is_read && <span className="dashboard-notification-new">NEW</span>}
              </div>
              <p>{item.message}</p>
              <div className="dashboard-notification-item-footer">
                <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
                {!item.is_read && (
                  <button type="button" onClick={() => markNotificationRead(item.id)}>Mark as read</button>
                )}
              </div>
            </article>
          ))}
        </div>
      </aside>

      <main className="dashboard-main">
        {children}
      </main>
    </div>
  );
}
