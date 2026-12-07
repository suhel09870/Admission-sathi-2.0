import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Card from "../components/common/Card";

export default function Scholarships() {
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [deadlineFilter, setDeadlineFilter] = useState("all");
  const [sortBy, setSortBy] = useState("deadline");
  const [today, setToday] = useState("");

  useEffect(() => {
    async function loadScholarships() {
      setLoading(true);
      setError("");

      const { data, error: scholarshipError } = await supabase
        .from("scholarships")
        .select(
          "id, title, provider, description, eligibility, amount, application_deadline, application_url, source_url, verification_status"
        )
        .eq("verification_status", "verified")
        .order("application_deadline", {
          ascending: true,
          nullsFirst: false,
        });

      if (scholarshipError) {
        console.error("Scholarships loading error:", scholarshipError);
        setError("Scholarships could not be loaded.");
        setLoading(false);
        return;
      }

      setScholarships(data || []);
      setToday(new Date().toISOString().slice(0, 10));
      setLoading(false);
    }

    loadScholarships();
  }, []);

  function isClosed(scholarship) {
    if (!today || !scholarship.application_deadline) return false;
    return String(scholarship.application_deadline).slice(0, 10) < today;
  }

  const normalizedQuery = query.trim().toLowerCase();

  const visibleScholarships = scholarships
    .filter((scholarship) => {
      if (normalizedQuery) {
        const haystack = [
          scholarship.title,
          scholarship.provider,
          scholarship.description,
          scholarship.eligibility,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!haystack.includes(normalizedQuery)) return false;
      }

      const closed = isClosed(scholarship);
      if (deadlineFilter === "open") return !closed;
      if (deadlineFilter === "closed") return closed;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "title") {
        return String(a.title || "").localeCompare(String(b.title || ""));
      }

      if (!a.application_deadline && !b.application_deadline) return 0;
      if (!a.application_deadline) return 1;
      if (!b.application_deadline) return -1;
      return String(a.application_deadline).localeCompare(
        String(b.application_deadline)
      );
    });

  if (loading) {
    return (
      <main className="simple-page scholarships-page">
        <section className="simple-page-hero">
          <span className="page-eyebrow">SCHOLARSHIP DISCOVERY</span>
          <h1>Loading scholarships...</h1>
          <p>Fetching verified scholarship opportunities.</p>
        </section>
      </main>
    );
  }

  if (error) {
    return (
      <main className="simple-page scholarships-page">
        <section className="simple-page-hero">
          <span className="page-eyebrow">SCHOLARSHIP DISCOVERY</span>
          <h1>Unable to load scholarships.</h1>
          <p>{error}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="simple-page scholarships-page">
      <section className="simple-page-hero">
        <span className="page-eyebrow">SCHOLARSHIP DISCOVERY</span>

        <h1>Find support for your education journey.</h1>

        <p>
          Explore verified scholarship opportunities and discover
          financial support options that can help you continue your
          education.
        </p>
      </section>

      {scholarships.length > 0 && (
        <section
          aria-label="Scholarship filters"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            maxWidth: "1180px",
            margin: "0 auto",
            padding: "0 20px 8px",
            boxSizing: "border-box",
          }}
        >
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, provider or eligibility"
            aria-label="Search scholarships"
            style={{
              flex: "1 1 240px",
              minWidth: 0,
              padding: "11px 14px",
              border: "1px solid #d1d5db",
              borderRadius: "10px",
              font: "inherit",
            }}
          />

          <select
            value={deadlineFilter}
            onChange={(event) => setDeadlineFilter(event.target.value)}
            aria-label="Filter by deadline"
            style={{
              flex: "0 1 170px",
              padding: "11px 12px",
              border: "1px solid #d1d5db",
              borderRadius: "10px",
              font: "inherit",
              background: "#fff",
            }}
          >
            <option value="all">All deadlines</option>
            <option value="open">Open or no deadline</option>
            <option value="closed">Deadline passed</option>
          </select>

          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            aria-label="Sort scholarships"
            style={{
              flex: "0 1 170px",
              padding: "11px 12px",
              border: "1px solid #d1d5db",
              borderRadius: "10px",
              font: "inherit",
              background: "#fff",
            }}
          >
            <option value="deadline">Soonest deadline</option>
            <option value="title">Name (A to Z)</option>
          </select>

          <span style={{ fontSize: "13px", color: "#6b7280" }}>
            {visibleScholarships.length} of {scholarships.length} shown
          </span>
        </section>
      )}

      <section className="simple-page-content scholarships-page-content">
        {scholarships.length === 0 ? (
          <div className="no-results">
            <div>🎓</div>
            <h3>No scholarships available</h3>
            <p>
              Verified scholarship information is not currently available.
            </p>
          </div>
        ) : visibleScholarships.length === 0 ? (
          <div className="no-results">
            <div>🔍</div>
            <h3>No scholarships match your filters</h3>
            <p>Try a different search word or clear the filters.</p>
          </div>
        ) : (
          visibleScholarships.map((scholarship) => (
            <Card
              as="article"
              className="simple-page-card"
              key={scholarship.id}
              style={{
                width: "100%",
                boxSizing: "border-box",
              }}
            >
              <div className="simple-page-card-icon">🎓</div>

              <span className="page-eyebrow">
                {scholarship.verification_status === "verified"
                  ? "VERIFIED SCHOLARSHIP"
                  : "VERIFICATION PENDING"}
              </span>

              <h3>{scholarship.title}</h3>

              {scholarship.provider && (
                <p>
                  <strong>Provider:</strong> {scholarship.provider}
                </p>
              )}

              {scholarship.description && (
                <p>{scholarship.description}</p>
              )}

              {scholarship.amount && (
                <p>
                  <strong>Amount:</strong> {scholarship.amount}
                </p>
              )}

              {scholarship.application_deadline && (
                <p>
                  <strong>Deadline:</strong>{" "}
                  {scholarship.application_deadline}
                  {isClosed(scholarship) ? " (closed)" : ""}
                </p>
              )}

              {scholarship.eligibility && (
                <p>
                  <strong>Eligibility:</strong>{" "}
                  {scholarship.eligibility}
                </p>
              )}

              <div className="scholarship-card-actions">
                <Link
                  to={`/scholarships/${scholarship.id}`}
                  className="view-college"
                >
                  View Scholarship →
                </Link>

                {scholarship.application_url && (
                  <a
                    href={scholarship.application_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="official-link"
                  >
                    Apply ↗
                  </a>
                )}
              </div>
            </Card>
          ))
        )}
      </section>
    </main>
  );
}
