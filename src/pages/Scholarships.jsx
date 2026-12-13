import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Card from "../components/common/Card";

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDeadlineState(scholarship, today) {
  if (!scholarship.application_deadline) return "no_deadline";
  return String(scholarship.application_deadline).slice(0, 10) < today
    ? "closed"
    : "open";
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Scholarships() {
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState("all");
  const [deadlineFilter, setDeadlineFilter] = useState("all");
  const [sortBy, setSortBy] = useState("deadline");
  const [today] = useState(getLocalDate);

  useEffect(() => {
    let active = true;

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

      if (!active) return;

      if (scholarshipError) {
        console.error("Scholarships loading error:", scholarshipError);
        setError("Scholarships could not be loaded. Please try again.");
        setLoading(false);
        return;
      }

      setScholarships(data || []);
      setLoading(false);
    }

    loadScholarships();

    return () => {
      active = false;
    };
  }, []);

  const providers = useMemo(
    () =>
      [...new Set(
        scholarships
          .map((item) => item.provider?.trim())
          .filter(Boolean)
      )].sort((a, b) => a.localeCompare(b)),
    [scholarships]
  );

  const counts = useMemo(() => {
    const result = { open: 0, closed: 0, no_deadline: 0 };

    scholarships.forEach((item) => {
      result[getDeadlineState(item, today)] += 1;
    });

    return result;
  }, [scholarships, today]);

  const visibleScholarships = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return scholarships
      .filter((scholarship) => {
        if (normalizedQuery) {
          const haystack = [
            scholarship.title,
            scholarship.provider,
            scholarship.description,
            scholarship.eligibility,
            scholarship.amount,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          if (!haystack.includes(normalizedQuery)) return false;
        }

        if (
          providerFilter !== "all" &&
          scholarship.provider !== providerFilter
        ) {
          return false;
        }

        const deadlineState = getDeadlineState(scholarship, today);
        if (deadlineFilter !== "all" && deadlineState !== deadlineFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "title") {
          return String(a.title || "").localeCompare(String(b.title || ""));
        }

        if (sortBy === "provider") {
          return String(a.provider || "").localeCompare(
            String(b.provider || "")
          );
        }

        if (sortBy === "latest") {
          return String(b.application_deadline || "").localeCompare(
            String(a.application_deadline || "")
          );
        }

        if (!a.application_deadline && !b.application_deadline) return 0;
        if (!a.application_deadline) return 1;
        if (!b.application_deadline) return -1;

        return String(a.application_deadline).localeCompare(
          String(b.application_deadline)
        );
      });
  }, [scholarships, query, providerFilter, deadlineFilter, sortBy, today]);

  function resetFilters() {
    setQuery("");
    setProviderFilter("all");
    setDeadlineFilter("all");
    setSortBy("deadline");
  }

  const hasActiveFilters =
    query.trim() !== "" ||
    providerFilter !== "all" ||
    deadlineFilter !== "all" ||
    sortBy !== "deadline";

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
          <button
            type="button"
            className="scholarship-reset-button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="simple-page scholarships-page">
      <section className="simple-page-hero">
        <span className="page-eyebrow">SCHOLARSHIP DISCOVERY · VERIFIED DATA</span>
        <h1>Find support for your education journey.</h1>
        <p>
          Explore verified scholarship opportunities, review published
          eligibility criteria and check official application information.
        </p>

        <div className="scholarship-hero-stats">
          <div>
            <strong>{scholarships.length}</strong>
            <span>Verified scholarships</span>
          </div>
          <div>
            <strong>{counts.open}</strong>
            <span>Upcoming deadlines</span>
          </div>
          <div>
            <strong>{counts.no_deadline}</strong>
            <span>No deadline published</span>
          </div>
        </div>
      </section>

      {scholarships.length > 0 && (
        <section className="scholarship-discovery" aria-label="Scholarship filters">
          <div className="scholarship-filter-heading">
            <div>
              <span className="page-eyebrow">DISCOVER OPPORTUNITIES</span>
              <h2>Find scholarships</h2>
              <p>Search verified records and narrow down the results.</p>
            </div>
            <span className="scholarship-result-count">
              {visibleScholarships.length} of {scholarships.length} shown
            </span>
          </div>

          <div className="scholarship-filter-controls">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, provider, amount or eligibility..."
              aria-label="Search scholarships"
            />

            <select
              value={providerFilter}
              onChange={(event) => setProviderFilter(event.target.value)}
              aria-label="Filter by provider"
            >
              <option value="all">All providers</option>
              {providers.map((provider) => (
                <option key={provider} value={provider}>
                  {provider}
                </option>
              ))}
            </select>

            <select
              value={deadlineFilter}
              onChange={(event) => setDeadlineFilter(event.target.value)}
              aria-label="Filter by deadline"
            >
              <option value="all">All deadline statuses</option>
              <option value="open">Upcoming deadline</option>
              <option value="no_deadline">No deadline published</option>
              <option value="closed">Deadline passed</option>
            </select>

            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort scholarships"
            >
              <option value="deadline">Soonest deadline</option>
              <option value="latest">Latest deadline</option>
              <option value="title">Name (A to Z)</option>
              <option value="provider">Provider (A to Z)</option>
            </select>
          </div>

          <div className="scholarship-filter-footer">
            <span>
              {counts.open} upcoming · {counts.closed} passed ·{" "}
              {counts.no_deadline} without a published deadline
            </span>
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters}>
                Reset filters
              </button>
            )}
          </div>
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
            <p>Try another search or reset the filters to see all scholarships.</p>
            <button
              type="button"
              className="scholarship-reset-button"
              onClick={resetFilters}
            >
              Clear all filters
            </button>
          </div>
        ) : (
          visibleScholarships.map((scholarship) => {
            const deadlineState = getDeadlineState(scholarship, today);

            return (
              <Card
                as="article"
                className="simple-page-card"
                key={scholarship.id}
                style={{ width: "100%", boxSizing: "border-box" }}
              >
                <div className="scholarship-card-topline">
                  <div className="simple-page-card-icon">🎓</div>
                  <span className="scholarship-verified-label">
                    <span aria-hidden="true">✓</span> Verified
                  </span>
                </div>

                <span className="page-eyebrow">VERIFIED SCHOLARSHIP</span>
                <h3>{scholarship.title}</h3>

                {scholarship.provider && (
                  <p>
                    <strong>Provider:</strong> {scholarship.provider}
                  </p>
                )}

                {scholarship.amount && (
                  <p className="scholarship-amount">
                    <strong>Published amount:</strong> {scholarship.amount}
                  </p>
                )}

                <div className={`scholarship-deadline-label is-${deadlineState}`}>
                  {deadlineState === "open"
                    ? "Upcoming deadline"
                    : deadlineState === "closed"
                      ? "Deadline passed"
                      : "No deadline published"}
                </div>

                {scholarship.application_deadline && (
                  <p>
                    <strong>Application deadline:</strong>{" "}
                    {formatDate(scholarship.application_deadline)}
                  </p>
                )}

                {scholarship.description && (
                  <p>{scholarship.description}</p>
                )}

                {scholarship.eligibility && (
                  <p>
                    <strong>Eligibility:</strong> {scholarship.eligibility}
                  </p>
                )}

                <div className="scholarship-card-actions">
                  <Link
                    to={`/scholarships/${scholarship.id}`}
                    className="view-college"
                  >
                    View details →
                  </Link>

                  {scholarship.application_url && (
                    <a
                      href={scholarship.application_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="official-link"
                    >
                      Official application ↗
                    </a>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </section>

      <p className="scholarship-data-note">
        Only records marked verified are displayed. Deadline availability
        reflects the published date; eligibility and award conditions must
        always be confirmed in the official scholarship notice.
      </p>
    </main>
  );
}
