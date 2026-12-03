import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [savedCount, setSavedCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardReload, setDashboardReload] = useState(0);

  const [applicationStats, setApplicationStats] = useState({
    total: 0,
    planning: 0,
    applied: 0,
    accepted: 0,
    rejected: 0,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setDashboardLoading(true);
      setDashboardError("");

      try {
        const {
          data: { user: currentUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (cancelled) return;

        setUser(currentUser);

        if (!currentUser) {
          setProfile(null);
          setSavedCount(0);
          setNotifications([]);
          setApplicationStats({
            total: 0,
            planning: 0,
            applied: 0,
            accepted: 0,
            rejected: 0,
          });
          return;
        }

        const {
          data: notificationData,
          error: notificationError,
        } = await supabase
          .from("notifications")
          .select("id, title, message, is_read, created_at")
          .eq("user_id", currentUser.id)
          .order("created_at", { ascending: false })
          .limit(10);

        if (notificationError) throw notificationError;

        const {
          data: profileData,
          error: profileError,
        } = await supabase
          .from("profiles")
          .select("full_name, preferred_course")
          .eq("id", currentUser.id)
          .maybeSingle();

        if (profileError) throw profileError;

        const {
          count: savedCollegeCount,
          error: savedError,
        } = await supabase
          .from("saved_colleges")
          .select("id", { count: "exact", head: true })
          .eq("user_id", currentUser.id);

        if (savedError) throw savedError;

        const {
          data: applications,
          error: applicationsError,
        } = await supabase
          .from("applications")
          .select("id, status")
          .eq("user_id", currentUser.id);

        if (applicationsError) throw applicationsError;
        if (cancelled) return;

        const stats = {
          total: applications?.length || 0,
          planning: 0,
          applied: 0,
          accepted: 0,
          rejected: 0,
        };

        (applications || []).forEach((application) => {
          const status = (application.status || "Planning").toLowerCase();

          if (status === "planning" || status === "preparing") {
            stats.planning++;
          } else if (
            status === "applied" ||
            status === "submitted" ||
            status === "under review" ||
            status === "shortlisted"
          ) {
            stats.applied++;
          } else if (status === "accepted") {
            stats.accepted++;
          } else if (status === "rejected") {
            stats.rejected++;
          }
        });

        setNotifications(notificationData || []);
        setProfile(profileData);
        setSavedCount(savedCollegeCount || 0);
        setApplicationStats(stats);
      } catch (error) {
        console.error("Dashboard loading error:", error);
        if (!cancelled) {
          setDashboardError(
            error?.message || "Unable to load dashboard data. Please try again."
          );
        }
      } finally {
        if (!cancelled) setDashboardLoading(false);
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [dashboardReload]);

  async function markNotificationRead(notificationId) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId);

    if (error) {
      console.error("Mark notification read error:", error);
      return;
    }

    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true }
          : notification
      )
    );
  }

  async function handleLogout() {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error);
      setLoggingOut(false);
      return;
    }

    navigate("/login", { replace: true });
  }

  const email = user?.email || "Student";
  const studentName =
    profile?.full_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    "Student";
  const preferredCourse =
    profile?.preferred_course?.trim();

  return (
    <main className="dashboard-page">
      <section className="dashboard-container" data-dashboard-state={dashboardLoading ? "loading" : dashboardError ? "error" : "ready"}>
        {dashboardLoading && (
          <div className="dashboard-status" role="status" aria-live="polite">
            <span className="dashboard-spinner" />
            <h2>Loading your dashboard...</h2>
            <p>Please wait while we fetch your admission details.</p>
          </div>
        )}

        {dashboardError && (
          <div className="dashboard-status dashboard-status-error" role="alert">
            <h2>Dashboard could not be loaded</h2>
            <p>{dashboardError}</p>
            <button
              type="button"
              className="dashboard-retry-button"
              onClick={() => setDashboardReload((value) => value + 1)}
            >
              Try Again
            </button>
          </div>
        )}

        <div className="dashboard-welcome">
          <div>
            <span className="page-eyebrow">
              STUDENT DASHBOARD
            </span>

            <h1>Welcome back, {studentName} 👋</h1>

            <p>
              Manage your admission journey from one place.
            </p>

            {preferredCourse && (
              <span className="dashboard-email">
                Preferred course: {preferredCourse}
              </span>
            )}

            <span className="dashboard-email">
              {email}
            </span>
          </div>

          <div className="dashboard-profile">
            <div className="dashboard-avatar">
              {studentName.charAt(0).toUpperCase()}
            </div>

            <span>{studentName}</span>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              style={{
                marginTop: "10px",
                padding: "9px 16px",
                border: "1px solid #e5e7eb",
                borderRadius: "9px",
                background: "#ffffff",
                color: "#111827",
                cursor: loggingOut
                  ? "not-allowed"
                  : "pointer",
                fontWeight: "600",
                fontSize: "13px",
                opacity: loggingOut ? 0.6 : 1,
              }}
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </div>

        {/* Application Progress */}
        <section
          className="dashboard-progress"
          style={{
            marginBottom: "30px",
            padding: "24px",
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "18px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <span className="page-eyebrow">
                APPLICATION PROGRESS
              </span>

              <h2
                style={{
                  margin: "7px 0 4px",
                  color: "#111827",
                }}
              >
                Your admission progress
              </h2>

              <p
                style={{
                  margin: 0,
                  color: "#6b7280",
                }}
              >
                Track the current status of your
                applications.
              </p>
            </div>

            <Link
              to="/my-applications"
              className="view-college"
            >
              View Applications →
            </Link>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(140px, 1fr))",
              gap: "12px",
              marginTop: "22px",
            }}
          >
            <div
              style={{
                padding: "16px",
                background: "#f8fafc",
                borderRadius: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#6b7280",
                  fontWeight: "700",
                }}
              >
                TOTAL
              </span>

              <strong
                style={{
                  display: "block",
                  fontSize: "25px",
                  marginTop: "5px",
                  color: "#111827",
                }}
              >
                {applicationStats.total}
              </strong>
            </div>

            <div
              style={{
                padding: "16px",
                background: "#fffbeb",
                borderRadius: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#92400e",
                  fontWeight: "700",
                }}
              >
                PLANNING
              </span>

              <strong
                style={{
                  display: "block",
                  fontSize: "25px",
                  marginTop: "5px",
                  color: "#92400e",
                }}
              >
                {applicationStats.planning}
              </strong>
            </div>

            <div
              style={{
                padding: "16px",
                background: "#eff6ff",
                borderRadius: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#1d4ed8",
                  fontWeight: "700",
                }}
              >
                APPLIED
              </span>

              <strong
                style={{
                  display: "block",
                  fontSize: "25px",
                  marginTop: "5px",
                  color: "#1d4ed8",
                }}
              >
                {applicationStats.applied}
              </strong>
            </div>

            <div
              style={{
                padding: "16px",
                background: "#f0fdf4",
                borderRadius: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#15803d",
                  fontWeight: "700",
                }}
              >
                ACCEPTED
              </span>

              <strong
                style={{
                  display: "block",
                  fontSize: "25px",
                  marginTop: "5px",
                  color: "#15803d",
                }}
              >
                {applicationStats.accepted}
              </strong>
            </div>

            <div
              style={{
                padding: "16px",
                background: "#fef2f2",
                borderRadius: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#b91c1c",
                  fontWeight: "700",
                }}
              >
                REJECTED
              </span>

              <strong
                style={{
                  display: "block",
                  fontSize: "25px",
                  marginTop: "5px",
                  color: "#b91c1c",
                }}
              >
                {applicationStats.rejected}
              </strong>
            </div>
          </div>
        </section>

        {/* Student Notifications */}
        <section
          className="dashboard-notifications"
          style={{
            marginBottom: "30px",
            padding: "24px",
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "18px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginBottom: "18px",
            }}
          >
            <div>
              <span className="page-eyebrow">
                NOTIFICATIONS
              </span>
              <h2 style={{ margin: "7px 0 0", color: "#111827" }}>
                Updates & Notifications
              </h2>
            </div>

            <span
              style={{
                padding: "7px 12px",
                borderRadius: "20px",
                background: "#eff6ff",
                color: "#1d4ed8",
                fontSize: "13px",
                fontWeight: "700",
              }}
            >
              {notifications.filter((item) => !item.is_read).length} Unread
            </span>
          </div>

          {notifications.length === 0 ? (
            <p style={{ color: "#6b7280", margin: 0 }}>
              No notifications yet. Application updates will appear here.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    border: "1px solid #e5e7eb",
                    background: notification.is_read ? "#ffffff" : "#f0fdf4",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong style={{ color: "#111827" }}>
                      {notification.title}
                    </strong>

                    {!notification.is_read && (
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: "700",
                          color: "#15803d",
                        }}
                      >
                        NEW
                      </span>
                    )}
                  </div>

                  <p
                    style={{
                      margin: "8px 0",
                      color: "#4b5563",
                      lineHeight: "1.6",
                    }}
                  >
                    {notification.message}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "12px", color: "#9ca3af" }}>
                      {new Date(notification.created_at).toLocaleString()}
                    </span>

                    {!notification.is_read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(notification.id)}
                        style={{
                          border: "none",
                          background: "transparent",
                          color: "#15803d",
                          fontWeight: "700",
                          cursor: "pointer",
                        }}
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="dashboard-grid">

          {/* My Profile */}
          <Link
            to="/profile"
            className="dashboard-card"
          >
            <div className="dashboard-icon">👤</div>

            <h2>My Profile</h2>

            <p>
              Manage your personal information and
              admission preferences.
            </p>

            <span>
              View Profile →
            </span>
          </Link>

          {/* Explore Colleges */}
          <Link
            to="/colleges"
            className="dashboard-card"
          >
            <div className="dashboard-icon">🎓</div>

            <h2>Explore Colleges</h2>

            <p>
              Find colleges and universities that match
              your goals.
            </p>

            <span>
              Explore →
            </span>
          </Link>

          {/* Explore Courses */}
          <Link
            to="/courses"
            className="dashboard-card"
          >
            <div className="dashboard-icon">📚</div>

            <h2>Explore Courses</h2>

            <p>
              Discover courses, programs and admission
              information.
            </p>

            <span>
              View Courses →
            </span>
          </Link>

          {/* Explore Exams */}
          <Link
            to="/exams"
            className="dashboard-card"
          >
            <div className="dashboard-icon">📝</div>

            <h2>Explore Exams</h2>

            <p>
              Discover entrance exams, eligibility and
              admission-related information.
            </p>

            <span>
              Explore Exams →
            </span>
          </Link>

          {/* Explore Scholarships */}
          <Link
            to="/scholarships"
            className="dashboard-card"
          >
            <div className="dashboard-icon">🎓</div>

            <h2>Explore Scholarships</h2>

            <p>
              Discover scholarships, eligibility, benefits
              and application opportunities.
            </p>

            <span>
              Explore Scholarships →
            </span>
          </Link>

          {/* Compare Colleges */}
          <Link
            to="/compare"
            className="dashboard-card"
          >
            <div className="dashboard-icon">⚖️</div>

            <h2>Compare Colleges</h2>

            <p>
              Compare colleges before making your
              admission decision.
            </p>

            <span>
              Compare →
            </span>
          </Link>

          {/* Saved Colleges */}
          <Link
            to="/saved-colleges"
            className="dashboard-card"
          >
            <div className="dashboard-icon">❤️</div>

            <h2>Saved Colleges</h2>

            <p>
              {savedCount === 0
                ? "Save colleges you want to consider later."
                : `${savedCount} ${
                    savedCount === 1
                      ? "college"
                      : "colleges"
                  } saved in your collection.`}
            </p>

            <span>
              {savedCount === 0
                ? "Explore Colleges →"
                : "View Saved Colleges →"}
            </span>
          </Link>

          {/* My Applications */}
          <Link
            to="/my-applications"
            className="dashboard-card"
          >
            <div className="dashboard-icon">📝</div>

            <h2>My Applications</h2>

            <p>
              {applicationStats.total === 0
                ? "Track your admission applications in one place."
                : `${applicationStats.total} ${
                    applicationStats.total === 1
                      ? "application"
                      : "applications"
                  } currently being tracked.`}
            </p>

            <span>
              {applicationStats.total === 0
                ? "Add Application →"
                : "View Applications →"}
            </span>
          </Link>

          {/* Important Dates */}
          <Link
            to="/important-dates"
            className="dashboard-card"
          >
            <div className="dashboard-icon">📅</div>

            <h2>Important Dates</h2>

            <p>
              Keep track of application deadlines and
              admission dates.
            </p>

            <span>
              View Important Dates →
            </span>
          </Link>

        </div>

        <section className="dashboard-next">

          <span className="page-eyebrow">
            YOUR ADMISSION JOURNEY
          </span>

          <h2>
            Everything you need, in one place.
          </h2>

          <p>
            Admission Saathi will help you discover
            colleges, compare options and keep track of
            your admission journey.
          </p>

          <div className="dashboard-actions">

            <Link
              to="/colleges"
              className="dashboard-primary"
            >
              Find Colleges
            </Link>

            <Link
              to="/compare"
              className="dashboard-secondary"
            >
              Compare Colleges
            </Link>

          </div>

        </section>

      </section>
    </main>
  );
}