import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    colleges: 0,
    programs: 0,
    scholarships: 0,
    importantDates: 0,
    students: 0,
    applications: 0,
  });

  const [recentStudents, setRecentStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadStats() {
      const [
        collegesResult,
        programsResult,
        scholarshipsResult,
        datesResult,
        studentsResult,
        applicationsResult,
        recentStudentsResult,
      ] = await Promise.all([
        supabase.from("colleges").select("*", { count: "exact", head: true }),
        supabase.from("programs").select("*", { count: "exact", head: true }),
        supabase.from("scholarships").select("*", { count: "exact", head: true }),
        supabase.from("important_dates").select("*", { count: "exact", head: true }),
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("applications").select("*", { count: "exact", head: true }),
        supabase
          .from("profiles")
          .select("id, full_name, city, preferred_course, created_at")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      const results = [
        collegesResult,
        programsResult,
        scholarshipsResult,
        datesResult,
        studentsResult,
        applicationsResult,
        recentStudentsResult,
      ];

      results.forEach((result) => {
        if (result.error) {
          console.error("Admin dashboard query error:", result.error);
        }
      });

      if (active) {
        setStats({
          colleges: collegesResult.count || 0,
          programs: programsResult.count || 0,
          scholarships: scholarshipsResult.count || 0,
          importantDates: datesResult.count || 0,
          students: studentsResult.count || 0,
          applications: applicationsResult.count || 0,
        });

        setRecentStudents(recentStudentsResult.data || []);
        setLoading(false);
      }
    }

    loadStats().catch((error) => {
      console.error("Admin dashboard stats error:", error);
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const cards = [
    { label: "Total Colleges", value: stats.colleges },
    { label: "Total Programs", value: stats.programs },
    { label: "Scholarships", value: stats.scholarships },
    { label: "Important Dates", value: stats.importantDates },
    { label: "Total Students", value: stats.students },
    { label: "Total Applications", value: stats.applications },
  ];

  return (
    <section className="admin-dashboard">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">ADMINISTRATION</span>
          <h1>Admin Dashboard</h1>
          <p>Manage Admission Saathi platform data.</p>
        </div>
      </div>

      <div className="admin-stats-grid">
        {cards.map((card) => (
          <article className="admin-stat-card" key={card.label}>
            <span>{card.label}</span>
            <strong>
              {loading ? "..." : card.value.toLocaleString("en-IN")}
            </strong>
          </article>
        ))}
      </div>

      <div className="admin-recent-students">
        <div className="admin-section-heading">
          <h2>Recent Student Registrations</h2>
          <span>Latest 5 students</span>
        </div>

        {loading ? (
          <p>Loading student registrations...</p>
        ) : recentStudents.length === 0 ? (
          <p>No student registrations found.</p>
        ) : (
          <div className="admin-recent-students-list">
            {recentStudents.map((student) => (
              <article
                className="admin-recent-student"
                key={student.id}
              >
                <div>
                  <strong>{student.full_name || "Name not provided"}</strong>
                  <span>
                    {[student.city, student.preferred_course]
                      .filter(Boolean)
                      .join(" · ") || "No additional details"}
                  </span>
                </div>

                <time>
                  {student.created_at
                    ? new Date(student.created_at).toLocaleDateString("en-IN")
                    : "Date unavailable"}
                </time>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="admin-welcome-card">
        <h2>Welcome to Admin Panel</h2>
        <p>
          Use the sidebar to manage colleges, programs, scholarships,
          and important admission dates.
        </p>
      </div>
    </section>
  );
}
