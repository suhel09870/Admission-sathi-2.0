import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

const statuses = [
  "All",
  "Planning",
  "Preparing",
  "Applied",
  "Submitted",
  "Under Review",
  "Shortlisted",
  "Accepted",
  "Rejected",
];

export default function ApplicationsManagement() {
  const [applications, setApplications] = useState([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [profiles, setProfiles] = useState({});
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingIds, setSavingIds] = useState({});
  const [statusUpdates, setStatusUpdates] = useState({});
  const [successMessage, setSuccessMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [unlockRequests, setUnlockRequests] = useState([]);
  const [unlockDurations, setUnlockDurations] = useState({});
  const [unlockAdminNotes, setUnlockAdminNotes] = useState({});
  const [unlockBusyIds, setUnlockBusyIds] = useState({});

  async function updateApplicationStatus(application) {
    if (savingIds[application.id]) return;

    const newStatus =
      statusUpdates[application.id] ??
      application.status ??
      "Planning";

    if (newStatus === (application.status || "Planning")) return;

    setSavingIds((previous) => ({
      ...previous,
      [application.id]: true,
    }));
    setActionError("");
    setSuccessMessage("");

    try {
      const { error: updateError } = await supabase
        .from("applications")
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", application.id);

      if (updateError) throw updateError;

      setApplications((previous) =>
        previous.map((item) =>
          item.id === application.id
            ? { ...item, status: newStatus }
            : item
        )
      );

      setStatusUpdates((previous) => {
        const next = { ...previous };
        delete next[application.id];
        return next;
      });

      try {
        const collegeName =
          application.colleges?.name || "your selected college";

        const { error: notificationError } = await supabase
          .from("notifications")
          .insert({
            user_id: application.user_id,
            application_id: application.id,
            title: "Application Status Updated",
            message: `Your application for ${collegeName} is now ${newStatus}.`,
          });

        if (notificationError) throw notificationError;

        setSuccessMessage(
          "Application status updated and student notified successfully."
        );
      } catch (notificationError) {
        console.error("Notification error:", notificationError);
        setSuccessMessage(
          "Application status updated, but notification could not be sent."
        );
      }
    } catch (updateError) {
      console.error("Status update error:", updateError);
      setActionError(
        updateError.message || "Application status could not be updated."
      );
    } finally {
      setSavingIds((previous) => {
        const next = { ...previous };
        delete next[application.id];
        return next;
      });
    }
  }

  async function toggleApplicationLock(application) {
    const nextLocked = !application.is_locked;
    setActionError("");
    setSuccessMessage("");

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Admin session not found.");

      const update = nextLocked
        ? {
            is_locked: true,
            locked_at: new Date().toISOString(),
            locked_by: user.id,
            unlock_expires_at: null,
          }
        : {
            is_locked: false,
            locked_at: null,
            locked_by: null,
            unlock_expires_at: null,
          };

      const { error } = await supabase
        .from("applications")
        .update(update)
        .eq("id", application.id);

      if (error) throw error;

      setApplications((previous) => previous.map((item) =>
        item.id === application.id ? { ...item, ...update } : item
      ));
      setSuccessMessage(nextLocked
        ? "Application locked successfully."
        : "Application permanently unlocked successfully.");
    } catch (error) {
      setActionError(error.message || "Lock status could not be changed.");
    }
  }

  async function reviewUnlockRequest(request, decision) {
    const durationHours = Number(unlockDurations[request.id]);

    if (decision === "approve" &&
        (!Number.isFinite(durationHours) || durationHours <= 0)) {
      setActionError("Approval se pehle valid unlock duration (hours) enter karein.");
      return;
    }

    setUnlockBusyIds((previous) => ({ ...previous, [request.id]: true }));
    setActionError("");
    setSuccessMessage("");

    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-application-unlock",
        {
          body: {
            requestId: request.id,
            decision,
            ...(decision === "approve" ? { durationHours } : {}),
            adminNote: unlockAdminNotes[request.id] || "",
          },
        }
      );

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const outcomes = [
        decision === "approve" ? "Unlock approved." : "Unlock request rejected.",
        data.notificationSent
          ? "Student notification sent."
          : `Notification failed: ${data.notificationError || "Unknown notification error."}`,
      ];

      if (decision === "approve") {
        outcomes.push(
          data.emailSent
            ? "Email sent successfully."
            : `Email not sent: ${data.emailError || "Email delivery failed."}`
        );
      }

      setSuccessMessage(outcomes.join(" "));
      setRetryCount((count) => count + 1);
    } catch (error) {
      setActionError(error.message || "Unlock request review failed.");
    } finally {
      setUnlockBusyIds((previous) => {
        const next = { ...previous };
        delete next[request.id];
        return next;
      });
    }
  }

  // Keep the clock ticking so temporary-access labels expire on screen.
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      setLoading(true);
      setLoadError("");

      try {
        const [
          { data: applicationData, error: applicationError },
          { data: profileData, error: profileError },
          { data: requestData, error: requestError },
        ] = await Promise.all([
          supabase
            .from("applications")
            .select(`
              id,
              user_id,
              college_id,
              program_id,
              status,
              is_locked,
              locked_at,
              locked_by,
              unlock_expires_at,
              notes,
              application_date,
              created_at,
              colleges (name, city, state),
              programs (program_name)
            `)
            .order("created_at", { ascending: false }),

          supabase
            .from("profiles")
            .select("id, full_name, city, preferred_course"),

          supabase
            .from("application_unlock_requests")
            .select("id, application_id, user_id, reason, status, requested_at, approved_until, admin_note")
            .order("requested_at", { ascending: false }),
        ]);

        if (applicationError) throw applicationError;
        if (profileError) throw profileError;
        setCurrentTime(Date.now());
        if (requestError) throw requestError;

        if (!active) return;

        const profileMap = {};
        (profileData || []).forEach((profile) => {
          profileMap[profile.id] = profile;
        });

        setProfiles(profileMap);
        setApplications(applicationData || []);
        setUnlockRequests(requestData || []);
      } catch (loadError) {
        console.error("Applications loading error:", loadError);

        if (active) {
          setLoadError(
            "Applications load nahi ho paayi. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadApplications();

    return () => {
      active = false;
    };
  }, [retryCount]);

  const filteredApplications = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return applications.filter((application) => {
      const student = profiles[application.user_id];
      const status = application.status || "Planning";

      const matchesStatus =
        filter === "All" || status === filter;

      const searchableValues = [
        student?.full_name,
        student?.city,
        student?.preferred_course,
        application.colleges?.name,
        application.colleges?.city,
        application.programs?.program_name,
        status,
      ];

      const matchesSearch =
        !searchText ||
        searchableValues.some((value) =>
          value?.toLowerCase().includes(searchText)
        );

      return matchesStatus && matchesSearch;
    });
  }, [applications, profiles, filter, search]);

  const statusCounts = useMemo(() => {
    const counts = { All: applications.length };

    statuses.slice(1).forEach((status) => {
      counts[status] = applications.filter(
        (application) =>
          (application.status || "Planning") === status
      ).length;
    });

    return counts;
  }, [applications]);

  function formatDate(date) {
    return date
      ? new Date(date).toLocaleDateString("en-IN")
      : "—";
  }

  return (
    <section className="admin-applications-management">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">ADMINISTRATION</span>
          <h1>Application Management</h1>
          <p>View and track student college applications.</p>
        </div>
      </div>

      <div className="admin-application-stats">
        {statuses.map((status) => (
          <button
            type="button"
            key={status}
            className={`admin-application-stat ${
              filter === status ? "active" : ""
            }`}
            onClick={() => setFilter(status)}
          >
            <span>
              {status === "All" ? "Total Applications" : status}
            </span>
            <strong>{statusCounts[status] || 0}</strong>
          </button>
        ))}
      </div>

      {successMessage && (
        <p className="admin-application-success" role="status">
          {successMessage}
        </p>
      )}
      {actionError && (
        <p className="admin-student-empty" role="alert">
          {actionError}
        </p>
      )}

      {loadError && !loading && (
        <div className="admin-student-empty" role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Retry loading applications
          </button>
        </div>
      )}

      <div className="admin-application-toolbar">
        <strong>
          {filteredApplications.length.toLocaleString("en-IN")} Applications
        </strong>

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search student, college or course..."
          aria-label="Search applications"
        />
      </div>

      {loading ? (
        <div className="admin-student-empty">
          Loading applications...
        </div>
      ) : loadError ? null : filteredApplications.length === 0 ? (
        <div className="admin-student-empty">
          No matching applications found.
        </div>
      ) : (
        <div className="admin-application-list">
          {filteredApplications.map((application) => {
            const student = profiles[application.user_id];
            const status = application.status || "Planning";
            const selectedStatus =
              statusUpdates[application.id] ?? status;
            const isSaving = Boolean(savingIds[application.id]);

            return (
              <article
                className="admin-application-card"
                key={application.id}
              >
                <div className="admin-application-card-heading">
                  <div>
                    <h3>
                      {student?.full_name || "Student name unavailable"}
                    </h3>
                    <span>
                      {student?.city || "City not provided"}
                    </span>
                  </div>

                  <div className="admin-application-status-control">
                    <select
                      value={selectedStatus}
                      disabled={isSaving}
                      onChange={(event) =>
                        setStatusUpdates((previous) => ({
                          ...previous,
                          [application.id]: event.target.value,
                        }))
                      }
                      aria-label={`Update status for ${
                        student?.full_name || "student"
                      }`}
                    >
                      {statuses.slice(1).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        updateApplicationStatus(application)
                      }
                      disabled={
                        isSaving || selectedStatus === status
                      }
                    >
                      {isSaving ? "Saving..." : "Save Status"}
                    </button>
                  </div>
                </div>

                <div style={{
                  display: "flex", flexWrap: "wrap", gap: "10px",
                  alignItems: "center", margin: "12px 0"
                }}>
                  <strong style={{
                    color: (application.is_locked === true || application.is_locked === "true") ? "#b91c1c" : "#166534",
                    fontSize: "13px"
                  }}>
                    {(application.is_locked === true || application.is_locked === "true")
                      ? (application.unlock_expires_at &&
                         new Date(application.unlock_expires_at).getTime() > currentTime
                          ? "Temporarily unlocked"
                          : "Locked")
                      : "Editable"}
                  </strong>
                  {application.is_locked && application.unlock_expires_at &&
                    new Date(application.unlock_expires_at).getTime() > currentTime && (
                      <span style={{ fontSize: "12px", color: "#166534" }}>
                        Temporary access until {new Date(application.unlock_expires_at).toLocaleString("en-IN")}
                      </span>
                    )}
                  <button
                    type="button"
                    onClick={() => toggleApplicationLock(application)}
                    style={{
                      border: "1px solid #d1d5db", borderRadius: "8px",
                      padding: "8px 12px", background: "#fff",
                      cursor: "pointer", fontWeight: "700"
                    }}
                  >
                    {(application.is_locked === true || application.is_locked === "true") ? "Unlock Permanently" : "Lock Application"}
                  </button>
                </div>

                {unlockRequests
                  .filter((request) =>
                    request.application_id === application.id &&
                    request.status === "pending"
                  )
                  .map((request) => (
                    <div key={request.id} style={{
                      margin: "12px 0", padding: "14px",
                      border: "1px solid #fed7aa", borderRadius: "10px",
                      background: "#fffaf5"
                    }}>
                      <strong>Student unlock request</strong>
                      <p style={{ margin: "6px 0", fontSize: "13px" }}>
                        {request.reason || "No reason provided"}
                      </p>
                      <label style={{
                        display: "grid", gap: "6px", width: "100%",
                        fontSize: "13px", fontWeight: "700", margin: "10px 0"
                      }}>
                        Admin note (optional; visible to student)
                        <textarea
                          rows="3"
                          maxLength={1000}
                          placeholder="Add a reason or instructions for the student..."
                          value={unlockAdminNotes[request.id] || ""}
                          onChange={(event) => setUnlockAdminNotes((previous) => ({
                            ...previous, [request.id]: event.target.value
                          }))}
                        />
                        <span style={{ fontSize: "11px", fontWeight: "400" }}>
                          {(unlockAdminNotes[request.id] || "").length}/1000 characters
                        </span>
                      </label>
                      <label style={{
                        display: "grid", gap: "6px", maxWidth: "220px",
                        fontSize: "13px", fontWeight: "700", margin: "10px 0"
                      }}>
                        Temporary unlock duration (hours)
                        <input
                          type="number"
                          min="1"
                          step="1"
                          placeholder="Enter hours"
                          value={unlockDurations[request.id] || ""}
                          onChange={(event) => setUnlockDurations((previous) => ({
                            ...previous, [request.id]: event.target.value
                          }))}
                        />
                      </label>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          disabled={Boolean(unlockBusyIds[request.id])}
                          onClick={() => reviewUnlockRequest(request, "approve")}
                        >
                          {unlockBusyIds[request.id] ? "Processing..." : "Approve Unlock"}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(unlockBusyIds[request.id])}
                          onClick={() => reviewUnlockRequest(request, "reject")}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}

                <div className="admin-application-details">
                  <div>
                    <span>College</span>
                    <strong>
                      {application.colleges?.name || "College unavailable"}
                    </strong>
                  </div>

                  <div>
                    <span>Program</span>
                    <strong>
                      {application.programs?.program_name || "Not specified"}
                    </strong>
                  </div>

                  <div>
                    <span>Preferred Course</span>
                    <strong>{student?.preferred_course || "—"}</strong>
                  </div>

                  <div>
                    <span>Application Date</span>
                    <strong>{formatDate(application.application_date)}</strong>
                  </div>

                  <div>
                    <span>Added On</span>
                    <strong>{formatDate(application.created_at)}</strong>
                  </div>
                </div>

                {application.notes && (
                  <p className="admin-application-notes">
                    <strong>Student Notes:</strong> {application.notes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
