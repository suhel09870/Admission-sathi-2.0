import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    colleges: 0,
    programs: 0,
    scholarships: 0,
    importantDates: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadStats() {
      const tables = [
        "colleges",
        "programs",
        "scholarships",
        "important_dates",
      ];

      const results = await Promise.all(
        tables.map((table) =>
          supabase
            .from(table)
            .select("*", { count: "exact", head: true })
        )
      );

      if (active) {
        setStats({
          colleges: results[0].count || 0,
          programs: results[1].count || 0,
          scholarships: results[2].count || 0,
          importantDates: results[3].count || 0,
        });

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
