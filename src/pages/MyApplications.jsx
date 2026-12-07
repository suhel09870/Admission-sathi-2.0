import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import ApplicationChecklist from "../components/student/ApplicationChecklist";

export default function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [unlockRequests, setUnlockRequests] = useState({});
  const [requestingId, setRequestingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const [editStatus, setEditStatus] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadApplications() {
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
            setError("Please log in to view your applications.");
          }
          return;
        }

        const { data, error: applicationError } = await supabase
          .from("applications")
          .select(`
            id,
            college_id,
            program_id,
            status,
            notes,
            application_date,
            created_at,
            updated_at,
            is_locked,
            locked_at,
            unlock_expires_at,
            colleges (
              id,
              name,
              city,
              state,
              institution_type,
              ownership,
              official_website
            ),
            programs (
              id,
              program_name,
              duration,
              fees
            )
          `)
          .eq("user_id", user.id)
          .order("created_at", {
            ascending: false,
          });

        if (applicationError) throw applicationError;
        setCurrentTime(Date.now());

        const { data: requestData, error: requestError } = await supabase
          .from("application_unlock_requests")
          .select("id, application_id, status, approved_until, requested_at")
          .eq("user_id", user.id)
          .order("requested_at", { ascending: false });

        if (requestError) throw requestError;

        if (isMounted) {
          setApplications(data || []);
          const requestMap = {};
          (requestData || []).forEach((request) => {
            if (!requestMap[request.application_id]) {
              requestMap[request.application_id] = request;
            }
          });
          setUnlockRequests(requestMap);
        }
      } catch (loadError) {
        console.error("Applications loading error:", loadError);
        if (isMounted) {
          setError(loadError?.message || "Applications could not be loaded.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadApplications();
    return () => {
      isMounted = false;
    };
  }, []);

  // Keep the clock ticking so a temporary unlock re-locks without a page reload.
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  function startEditing(application) {
    setEditingId(application.id);

    setEditStatus(
      application.status || "Planning"
    );

    setEditDate(
      application.application_date || ""
    );

    setEditNotes(
      application.notes || ""
    );

    setError("");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditStatus("");
    setEditDate("");
    setEditNotes("");
  }

  async function saveApplication(applicationId) {
    setSavingId(applicationId);
    setError("");

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please log in first.");

      const { data, error: updateError } = await supabase
        .from("applications")
        .update({
          status: editStatus,
          application_date: editDate || null,
          notes: editNotes.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", applicationId)
        .eq("user_id", user.id)
        .select(`
          id, college_id, program_id, status, notes,
          application_date, created_at, updated_at,
          is_locked, locked_at, unlock_expires_at,
          colleges (id, name, city, state, institution_type, ownership, official_website),
          programs (id, program_name, duration, fees)
        `)
        .single();

      if (updateError) throw updateError;

      setApplications((previous) =>
        previous.map((application) =>
          application.id === applicationId ? data : application
        )
      );
      cancelEditing();
    } catch (error) {
      console.error("Application update error:", error);
      setError(error.message || "Application could not be updated.");
    } finally {
      setSavingId(null);
    }
  }

  async function requestUnlock(application) {
    setRequestingId(application.id);
    setError("");

    try {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please log in first.");

      const { data, error: requestError } = await supabase
        .from("application_unlock_requests")
        .insert({
          application_id: application.id,
          user_id: user.id,
          reason: "Please allow temporary access to edit my application.",
        })
        .select("id, application_id, status, approved_until, requested_at")
        .single();

      if (requestError) throw requestError;

      setUnlockRequests((previous) => ({
        ...previous,
        [application.id]: data,
      }));
    } catch (requestError) {
      setError(requestError.message || "Unlock request could not be submitted.");
    } finally {
      setRequestingId(null);
    }
  }

  async function removeApplication(applicationId) {
    setRemovingId(applicationId);
    setError("");

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please log in first.");

      const { error: removeError } = await supabase
        .from("applications")
        .delete()
        .eq("id", applicationId)
        .eq("user_id", user.id);

      if (removeError) throw removeError;

      setApplications((previous) =>
        previous.filter((application) => application.id !== applicationId)
      );
    } catch (error) {
      console.error("Application removal error:", error);
      setError(error.message || "Application could not be removed.");
    } finally {
      setRemovingId(null);
    }
  }

  function getStatusClass(status) {
    const value = (status || "")
      .toLowerCase()
      .replace(/\s+/g, "-");

    return `application-status ${value}`;
  }

  if (loading) {
    return (
      <main className="colleges-page my-applications-page">
        <section className="college-hero">
          <span className="page-eyebrow">
            MY APPLICATIONS
          </span>

          <h1>Loading your applications...</h1>

          <p>
            Getting your admission applications.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="colleges-page my-applications-page">
      <section className="college-hero">
        <div>
          <span className="page-eyebrow">
            MY APPLICATIONS
          </span>

          <h1>Track your applications.</h1>

          <p>
            Keep your college applications organised
            in one place.
          </p>
        </div>

        <div
          style={{
            fontSize: "14px",
            fontWeight: "700",
            color: "#111827",
          }}
        >
          {applications.length}{" "}
          {applications.length === 1
            ? "application"
            : "applications"}
        </div>
      </section>

      <section className="college-content">
        <div
          className="college-results"
          style={{
            width: "100%",
          }}
        >
          {error && (
            <p
              style={{
                color: "#dc2626",
                background: "#fef2f2",
                padding: "12px 14px",
                borderRadius: "10px",
                marginBottom: "20px",
              }}
            >
              {error}
            </p>
          )}

          {error ? (
            <div className="no-results" role="alert">
              <h3>Applications could not be loaded</h3>
              <p>Please refresh the page and try again.</p>
            </div>
          ) : applications.length === 0 ? (
            <div
              className="no-results"
              style={{
                padding: "70px 25px",
              }}
            >
              <div
                style={{
                  fontSize: "42px",
                  marginBottom: "15px",
                }}
              >
                📝
              </div>

              <h3>No applications yet</h3>

              <p>
                Add a program to My Applications from
                any college detail page.
              </p>

              <Link
                to="/colleges"
                className="view-college"
                style={{
                  display: "inline-block",
                  marginTop: "15px",
                }}
              >
                Explore Colleges →
              </Link>
            </div>
          ) : (
            <>
              <div className="results-header">
                <div>
                  <span>
                    YOUR APPLICATION JOURNEY
                  </span>

                  <h2>
                    {applications.length}{" "}
                    {applications.length === 1
                      ? "Application"
                      : "Applications"}
                  </h2>
                </div>
              </div>

              <div className="college-list">
                {applications.map((application) => {
                  const college =
                    application.colleges;

                  const program =
                    application.programs;

                  const isEditing =
                    editingId === application.id;
                  const unlockRequest = unlockRequests[application.id];
                  const isLocked = Boolean(
                    application.is_locked &&
                    (!application.unlock_expires_at ||
                      new Date(application.unlock_expires_at).getTime() <= currentTime)
                  );

                  return (
                    <article
                      className="college-card"
                      key={application.id}
                    >
                      <div className="college-logo">
                        A+
                      </div>

                      <div className="college-info">
                        <div className="college-topline">
                          <span className="college-type">
                            {college?.institution_type ||
                              "Institution"}
                          </span>

                          {!isEditing && (
                            <span
                              className={getStatusClass(
                                application.status
                              )}
                            >
                              {application.status ||
                                "Planning"}
                            </span>
                          )}
                        </div>

                        <h3>
                          {program?.program_name ||
                            "Program"}
                        </h3>

                        <p className="college-location">
                          📍{" "}
                          {college?.name || "College"}
                          {college?.city ? ` • ${college.city}` : ""}
                          {college?.state ? `, ${college.state}` : ""}
                        </p>

                        {isLocked && (
                          <div style={{
                            marginTop: "14px", padding: "12px",
                            borderRadius: "9px", background: "#fff7ed",
                            color: "#9a3412", fontSize: "13px"
                          }}>
                            <strong>Application locked by admin.</strong>
                            <div>You cannot edit or remove this application until access is approved.</div>
                            {unlockRequest?.status === "pending" ? (
                              <p style={{ margin: "8px 0 0" }}>Unlock request pending admin approval.</p>
                            ) : unlockRequest?.status === "rejected" ? (
                              <p style={{ margin: "8px 0 0" }}>Your last unlock request was rejected. You may submit another request.</p>
                            ) : null}
                          </div>
                        )}

                        {unlockRequest?.status === "approved" &&
                          unlockRequest.approved_until &&
                          application.is_locked &&
                          new Date(unlockRequest.approved_until).getTime() > currentTime && (
                            <p style={{ marginTop: "10px", color: "#166534", fontSize: "13px" }}>
                              Temporary access until: {new Date(unlockRequest.approved_until).toLocaleString("en-IN")}
                            </p>
                          )}

                        <ApplicationChecklist applicationId={application.id} />

                        {isEditing ? (
                          <div
                            style={{
                              marginTop: "18px",
                              display: "grid",
                              gap: "14px",
                            }}
                          >
                            <label
                              style={{
                                display: "grid",
                                gap: "6px",
                                fontWeight: "700",
                                fontSize: "13px",
                              }}
                            >
                              Application status

                              <select
                                disabled={[
                                  "Under Review",
                                  "Shortlisted",
                                  "Accepted",
                                  "Rejected",
                                ].includes(editStatus)}
                                value={editStatus}
                                onChange={(e) =>
                                  setEditStatus(
                                    e.target.value
                                  )
                                }
                                style={{
                                  padding: "11px",
                                  borderRadius: "9px",
                                  border:
                                    "1px solid #d1d5db",
                                  background: "#fff",
                                }}
                              >
                                {[
                                  "Under Review",
                                  "Shortlisted",
                                  "Accepted",
                                  "Rejected",
                                ].includes(editStatus) && (
                                  <option value={editStatus}>
                                    {editStatus} (Admin update)
                                  </option>
                                )}

                                <option value="Planning">
                                  Planning
                                </option>

                                <option value="Preparing">
                                  Preparing
                                </option>

                                <option value="Applied">
                                  Applied
                                </option>

                                <option value="Submitted">
                                  Submitted
                                </option>
                              </select>
                            </label>

                            <label
                              style={{
                                display: "grid",
                                gap: "6px",
                                fontWeight: "700",
                                fontSize: "13px",
                              }}
                            >
                              Application date

                              <input
                                type="date"
                                value={editDate}
                                onChange={(e) =>
                                  setEditDate(
                                    e.target.value
                                  )
                                }
                                style={{
                                  padding: "11px",
                                  borderRadius: "9px",
                                  border:
                                    "1px solid #d1d5db",
                                }}
                              />
                            </label>

                            <label
                              style={{
                                display: "grid",
                                gap: "6px",
                                fontWeight: "700",
                                fontSize: "13px",
                              }}
                            >
                              Notes

                              <textarea
                                value={editNotes}
                                onChange={(e) =>
                                  setEditNotes(
                                    e.target.value
                                  )
                                }
                                placeholder="Add notes about this application..."
                                rows="3"
                                style={{
                                  padding: "11px",
                                  borderRadius: "9px",
                                  border:
                                    "1px solid #d1d5db",
                                  resize: "vertical",
                                }}
                              />
                            </label>
                          </div>
                        ) : (
                          <>
                            <div className="college-meta">
                              {program?.duration && (
                                <span>
                                  Duration:{" "}
                                  {program.duration}
                                </span>
                              )}

                              {program?.fees && (
                                <span>
                                  Fees:{" "}
                                  {program.fees}
                                </span>
                              )}

                              {application.application_date && (
                                <span>
                                  Applied:{" "}
                                  {
                                    application.application_date
                                  }
                                </span>
                              )}
                            </div>

                            {application.notes && (
                              <p
                                style={{
                                  marginTop: "10px",
                                  color: "#6b7280",
                                }}
                              >
                                <strong>
                                  Notes:
                                </strong>{" "}
                                {application.notes}
                              </p>
                            )}
                          </>
                        )}
                      </div>

                      <div className="college-actions">
                        {!isEditing &&
                          college?.official_website && (
                            <a
                              href={
                                college.official_website
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="official-link"
                            >
                              Official Website ↗
                            </a>
                          )}

                        {!isEditing &&
                          college?.id && (
                            <Link
                              to={
                                "/colleges/" +
                                college.id
                              }
                              className="view-college"
                            >
                              View College →
                            </Link>
                          )}

                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                saveApplication(
                                  application.id
                                )
                              }
                              disabled={
                                savingId ===
                                application.id
                              }
                              style={{
                                border: "none",
                                background: "#111827",
                                color: "#fff",
                                borderRadius: "10px",
                                padding: "10px 14px",
                                cursor:
                                  savingId ===
                                  application.id
                                    ? "not-allowed"
                                    : "pointer",
                                fontWeight: "700",
                                opacity:
                                  savingId ===
                                  application.id
                                    ? 0.6
                                    : 1,
                              }}
                            >
                              {savingId ===
                              application.id
                                ? "Saving..."
                                : "Save Changes"}
                            </button>

                            <button
                              type="button"
                              onClick={
                                cancelEditing
                              }
                              style={{
                                border:
                                  "1px solid #e5e7eb",
                                background: "#fff",
                                color: "#111827",
                                borderRadius: "10px",
                                padding: "10px 14px",
                                cursor: "pointer",
                                fontWeight: "700",
                              }}
                            >
                              Cancel
                            </button>
                          </>
                        ) : isLocked ? (
                          <button
                            type="button"
                            onClick={() => requestUnlock(application)}
                            disabled={
                              requestingId === application.id ||
                              unlockRequest?.status === "pending"
                            }
                            style={{
                              border: "none", background: "#111827", color: "#fff",
                              borderRadius: "10px", padding: "10px 14px",
                              cursor: "pointer", fontWeight: "700",
                              opacity: requestingId === application.id ||
                                unlockRequest?.status === "pending" ? 0.6 : 1
                            }}
                          >
                            {requestingId === application.id
                              ? "Requesting..."
                              : unlockRequest?.status === "pending"
                                ? "Request Pending"
                                : "Request Unlock"}
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                startEditing(
                                  application
                                )
                              }
                              style={{
                                border:
                                  "1px solid #e5e7eb",
                                background: "#fff",
                                color: "#111827",
                                borderRadius: "10px",
                                padding: "10px 14px",
                                cursor: "pointer",
                                fontWeight: "700",
                              }}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                removeApplication(
                                  application.id
                                )
                              }
                              disabled={
                                removingId ===
                                application.id
                              }
                              style={{
                                border:
                                  "1px solid #e5e7eb",
                                background: "#fff",
                                color: "#dc2626",
                                borderRadius: "10px",
                                padding: "10px 14px",
                                cursor:
                                  removingId ===
                                  application.id
                                    ? "not-allowed"
                                    : "pointer",
                                fontWeight: "700",
                                opacity:
                                  removingId ===
                                  application.id
                                    ? 0.6
                                    : 1,
                              }}
                            >
                              {removingId ===
                              application.id
                                ? "Removing..."
                                : "Remove"}
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}