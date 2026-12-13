import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import UpcomingDeadlines from "../components/student/UpcomingDeadlines";

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [savedCount, setSavedCount] = useState(0);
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

          </div>
        </div>

        <section className="dashboard-overview" aria-label="Admission overview">
          <div className="dashboard-section-heading">
            <div>
              <span className="page-eyebrow">YOUR OVERVIEW</span>
              <h2>Admission at a glance</h2>
              <p>Your current activity, saved colleges and application progress.</p>
            </div>
            <Link to="/my-applications" className="dashboard-overview-link">
              Track applications →
            </Link>
          </div>

          <div className="dashboard-overview-grid">
            <article className="dashboard-overview-card">
              <span className="dashboard-overview-icon">▣</span>
              <span className="dashboard-overview-label">Total applications</span>
              <strong>{applicationStats.total}</strong>
              <small>Applications in your account</small>
            </article>

            <article className="dashboard-overview-card">
              <span className="dashboard-overview-icon">◷</span>
              <span className="dashboard-overview-label">In progress</span>
              <strong>{applicationStats.planning + applicationStats.applied}</strong>
              <small>Planning, submitted or under review</small>
            </article>

            <article className="dashboard-overview-card">
              <span className="dashboard-overview-icon">♡</span>
              <span className="dashboard-overview-label">Saved colleges</span>
              <strong>{savedCount}</strong>
              <small>Colleges in your shortlist</small>
            </article>

            <article className="dashboard-overview-card">
              <span className="dashboard-overview-icon">✓</span>
              <span className="dashboard-overview-label">Accepted</span>
              <strong>{applicationStats.accepted}</strong>
              <small>Accepted applications</small>
            </article>
          </div>
        </section>

        <section className="dashboard-quick-actions" aria-label="Quick actions">
          <div className="dashboard-section-heading">
            <div>
              <span className="page-eyebrow">QUICK ACCESS</span>
              <h2>What would you like to do?</h2>
            </div>
          </div>

          <div className="dashboard-quick-grid">
            <Link to="/colleges" className="dashboard-quick-card">
              <span>🎓</span>
              <strong>Find colleges</strong>
              <small>Explore verified institutions</small>
              <b>Explore →</b>
            </Link>
            <Link to="/my-applications" className="dashboard-quick-card">
              <span>📋</span>
              <strong>My applications</strong>
              <small>Review your admission progress</small>
              <b>View applications →</b>
            </Link>
            <Link to="/important-dates" className="dashboard-quick-card">
              <span>📅</span>
              <strong>Important dates</strong>
              <small>Check verified admission dates</small>
              <b>View dates →</b>
            </Link>
            <Link to="/profile" className="dashboard-quick-card">
              <span>👤</span>
              <strong>Complete your profile</strong>
              <small>Manage your student information</small>
              <b>View profile →</b>
            </Link>
          </div>
        </section>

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
        <UpcomingDeadlines />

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