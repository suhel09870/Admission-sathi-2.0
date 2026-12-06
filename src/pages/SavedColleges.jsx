
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function SavedColleges() {
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadSavedColleges() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) {
          if (isMounted) {
            setError("Please log in to view your saved colleges.");
          }
          return;
        }

        const { data: savedData, error: savedError } = await supabase
          .from("saved_colleges")
          .select("college_id, created_at")
          .eq("user_id", user.id)
          .order("created_at", {
            ascending: false,
          });

        if (savedError) throw savedError;

        if (!savedData || savedData.length === 0) {
          if (isMounted) setColleges([]);
          return;
        }

        const collegeIds = savedData.map((item) => item.college_id);
        const { data: collegeData, error: collegeError } = await supabase
          .from("colleges")
          .select("*")
          .in("id", collegeIds)
          .eq("verification_status", "verified");

        if (collegeError) throw collegeError;

        const savedOrder = new Map(
          savedData.map((item, index) => [item.college_id, index])
        );
        const sortedColleges = [...(collegeData || [])].sort(
          (a, b) =>
            (savedOrder.get(a.id) ?? 9999) -
            (savedOrder.get(b.id) ?? 9999)
        );

        if (isMounted) setColleges(sortedColleges);
      } catch (loadError) {
        console.error("Saved colleges loading error:", loadError);
        if (isMounted) {
          setError(loadError?.message || "Saved colleges could not be loaded.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadSavedColleges();
    return () => {
      isMounted = false;
    };
  }, []);

    async function removeCollege(collegeId) {
    setRemovingId(collegeId);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        setError("Please log in first.");
        return;
      }

      const { error: removeError } = await supabase
        .from("saved_colleges")
        .delete()
        .eq("user_id", user.id)
        .eq("college_id", collegeId);

      if (removeError) throw removeError;

      setColleges((previous) =>
        previous.filter((college) => college.id !== collegeId)
      );
    } catch (removeError) {
      console.error("Remove saved college error:", removeError);

      setError(
        removeError?.message || "Could not remove this college. Please try again."
      );
    } finally {
      setRemovingId(null);
    }
  }

  if (loading) {
    return (
      <main className="colleges-page saved-colleges-page">
        <section className="college-hero">
          <span className="page-eyebrow">
            SAVED COLLEGES
          </span>

          <h1>Loading your saved colleges...</h1>

          <p>
            Getting your saved colleges from Admission
            Saathi.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="colleges-page saved-colleges-page">
      <section className="college-hero">
        <div>
          <span className="page-eyebrow">
            SAVED COLLEGES
          </span>

          <h1>Your saved colleges.</h1>

          <p>
            Keep the colleges you are interested in one
            place.
          </p>
        </div>

        <div className="saved-colleges-count">
          {colleges.length} saved
        </div>
      </section>

      <section className="college-content">
        <div className="college-results saved-colleges-results">
          {error && (
            <p className="saved-colleges-error">
              {error}
            </p>
          )}

          {error ? (
            <div className="no-results" role="alert">
              <h3>Saved colleges could not be loaded</h3>
              <p>Please refresh the page and try again.</p>
            </div>
          ) : colleges.length === 0 ? (
            <div className="no-results saved-colleges-empty">
              <div className="saved-colleges-empty-icon">
                ♡
              </div>

              <h3>No saved colleges yet</h3>

              <p>
                Explore colleges and save the ones you
                want to consider later.
              </p>

              <Link
                to="/colleges"
                className="view-college saved-colleges-explore"
              >
                Explore Colleges →
              </Link>
            </div>
          ) : (
            <>
              <div className="results-header">
                <div>
                  <span>YOUR COLLECTION</span>

                  <h2>
                    {colleges.length} Saved{" "}
                    {colleges.length === 1
                      ? "College"
                      : "Colleges"}
                  </h2>
                </div>
              </div>

              <div className="college-list">
                {colleges.map((college) => (
                  <article
                    className="college-card saved-colleges-card"
                    key={college.id}
                  >
                    <div className="college-logo">
                      A+
                    </div>

                    <div className="college-info">
                      <div className="college-topline">
                        <span className="college-type">
                          {college.institution_type ||
                            college.category ||
                            "Institution"}
                        </span>

                        <span className="verified-badge">
                          {college.verification_status === "verified" ? "✓ Verified" : "Verification pending"}
                        </span>
                      </div>

                      <h3>{college.name}</h3>

                      <p className="college-location">
                        📍 {college.city || "India"}
                        {college.state
                          ? ", " + college.state
                          : ""}
                      </p>

                      <div className="college-meta">
                        {college.ownership && (
                          <span>
                            {college.ownership}
                          </span>
                        )}

                        {college.established_year && (
                          <span>
                            Est.{" "}
                            {college.established_year}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="college-actions">
                      <button
                        type="button"
                        className="saved-college-remove"
                        onClick={() =>
                          removeCollege(college.id)
                        }
                        disabled={
                          removingId === college.id
                        }
                      >
                        {removingId === college.id
                          ? "Removing..."
                          : "♥ Remove"}
                      </button>

                      <Link
                        to={`/colleges/${college.id}`}
                        className="view-college"
                      >
                        View College →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
