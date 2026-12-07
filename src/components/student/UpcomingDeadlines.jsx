import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useLanguage } from "../../i18n/useLanguage";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function collegeName(relation) {
  const college = Array.isArray(relation) ? relation[0] : relation;
  return college?.name || "";
}

export default function UpcomingDeadlines() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [today, setToday] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDeadlines() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        const [savedResult, applicationResult] = await Promise.all([
          supabase.from("saved_colleges").select("college_id").eq("user_id", user.id),
          supabase.from("applications").select("college_id").eq("user_id", user.id),
        ]);

        if (savedResult.error) throw savedResult.error;
        if (applicationResult.error) throw applicationResult.error;

        const collegeIds = [
          ...new Set(
            [...(savedResult.data || []), ...(applicationResult.data || [])]
              .map((row) => row.college_id)
              .filter(Boolean)
          ),
        ];

        const todayIso = new Date().toISOString().slice(0, 10);
        if (active) setToday(todayIso);

        if (collegeIds.length === 0) return;

        // Same rule as the rest of the site: only verified dates reach students.
        const { data, error } = await supabase
          .from("important_dates")
          .select("id, title, date, college_id, colleges (name)")
          .eq("verification_status", "verified")
          .in("college_id", collegeIds)
          .gte("date", todayIso)
          .order("date", { ascending: true })
          .limit(5);

        if (error) throw error;
        if (active) setItems(data || []);
      } catch (error) {
        console.error("Upcoming deadlines error:", error);
      } finally {
        if (active) setLoaded(true);
      }
    }

    loadDeadlines();

    return () => {
      active = false;
    };
  }, []);

  if (!loaded) return null;

  function daysLabel(dateValue) {
    const days = Math.round(
      (Date.parse(String(dateValue).slice(0, 10)) - Date.parse(today)) / MS_PER_DAY
    );

    if (Number.isNaN(days)) return "";
    if (days <= 0) return t("deadlines.today");
    if (days === 1) return t("deadlines.tomorrow");
    return t("deadlines.inDays", { n: days });
  }

  return (
    <section
      aria-label={t("deadlines.title")}
      style={{
        margin: "0 0 22px",
        padding: "18px",
        border: "1px solid #fed7aa",
        borderRadius: "14px",
        background: "#fffaf5",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "18px" }}>📅 {t("deadlines.title")}</h2>
        <Link to="/important-dates" className="view-college">
          {t("deadlines.viewAll")} →
        </Link>
      </div>

      {items.length === 0 ? (
        <p style={{ margin: "10px 0 0", color: "#6b7280", fontSize: "14px" }}>
          {t("deadlines.empty")}
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0, display: "grid", gap: "10px" }}>
          {items.map((item) => (
            <li
              key={item.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
                fontSize: "14px",
              }}
            >
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <strong>{item.title}</strong>
                {collegeName(item.colleges) ? ` · ${collegeName(item.colleges)}` : ""}
              </span>
              <span style={{ color: "#9a3412", fontWeight: 700 }}>
                {new Date(item.date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                {daysLabel(item.date) ? ` (${daysLabel(item.date)})` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
