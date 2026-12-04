
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

const statuses = [
  "All",
  "Planning",
  "Submitted",
  "Under Review",
  "Shortlisted",
  "Accepted",
  "Rejected",
];

export default function ApplicationsManagement() {
  const [applications, setApplications] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
const [statusUpdates, setStatusUpdates] = useState({});
const [successMessage, setSuccessMessage] = useState("");

async function updateApplicationStatus(application) {
  const newStatus =
    statusUpdates[application.id] ??
    application.status ??
    "Planning";

  setSavingId(application.id);
  setError("");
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
        item.id === application.id ? { ...item, status: newStatus } : item
      )
    );

    try {
      const collegeName = application.colleges?.name || "your selected college";
      const { error: notificationError } = await supabase
        .from("notifications")
        .insert({
          user_id: application.user_id,
          application_id: application.id,
          title: "Application Status Updated",
          message: `Your application for ${collegeName} is now ${newStatus}.`,
        });

      if (notificationError) throw notificationError;

      setSuccessMessage("Application status updated and student notified successfully.");
    } catch (notificationError) {
      console.error("Notification error:", notificationError);
      setSuccessMessage("Application status updated, but notification could not be sent.");
    }
  } catch (error) {
    console.error("Status update error:", error);
    setError(error.message || "Application status could not be updated.");
  } finally {
    setSavingId(null);
  }
}

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      setLoading(true);
      setError("");

      const [
        { data: applicationData, error: applicationError },
        { data: profileData, error: profileError },
      ] = await Promise.all([
        supabase
          .from("applications")
          .select(`
            id,
            user_id,
            college_id,
            program_id,
            status,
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
      ]);

      if (!active) return;

      if (applicationError || profileError) {
        console.error(
          "Applications loading error:",
          applicationError || profileError
        );
        setError("Applications load nahi ho paayi. Please try again.");
      } else {
        const profileMap = {};
        (profileData || []).forEach((profile) => {
          profileMap[profile.id] = profile;
        });

        setProfiles(profileMap);
        setApplications(applicationData || []);
      }

      setLoading(false);
    }

    loadApplications();

    return () => {
      active = false;
    };
  }, []);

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
            <span>{status === "All" ? "Total Applications" : status}</span>
            <strong>{statusCounts[status] || 0}</strong>
          </button>
        ))}
      </div>
      {successMessage && (
         <p className="admin-application-success">
           {successMessage}
         </p>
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
      ) : error ? (
        <div className="admin-student-empty">{error}</div>
      ) : filteredApplications.length === 0 ? (
        <div className="admin-student-empty">
          No matching applications found.
        </div>
      ) : (
        <div className="admin-application-list">
          {filteredApplications.map((application) => {
            const student = profiles[application.user_id];
            const status = application.status || "Planning";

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
    value={statusUpdates[application.id] ?? status}
    onChange={(event) =>
      setStatusUpdates((previous) => ({
        ...previous,
        [application.id]: event.target.value,
      }))
    }
    aria-label={`Update status for ${student?.full_name || "student"}`}
  >
    {statuses.slice(1).map((option) => (
      <option key={option} value={option}>
        {option}
      </option>
    ))}
  </select>

  <button
    type="button"
    onClick={() => updateApplicationStatus(application)}
    disabled={
      savingId === application.id ||
      (statusUpdates[application.id] ?? status) === status
    }
  >
    {savingId === application.id ? "Saving..." : "Save Status"}
  </button>
</div>
                </div>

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
