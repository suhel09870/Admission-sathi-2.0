
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function StudentManagement() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [applicationsError, setApplicationsError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStudents() {
      setLoading(true);
      setError("");

      const { data, error: queryError } = await supabase
        .from("profiles")
        .select("id, full_name, city, preferred_course, created_at")
        .order("created_at", { ascending: false });

      if (!active) return;

      if (queryError) {
        console.error("Student loading error:", queryError);
        setError("Students load nahi ho paaye. Please try again.");
      } else {
        setStudents(data || []);
      }

      setLoading(false);
    }

    loadStudents();

    return () => {
      active = false;
    };
  }, []);

  async function openStudentDetails(student) {
    setSelectedStudent(student);
    setApplications([]);
    setApplicationsError("");
    setApplicationsLoading(true);

    const { data, error: queryError } = await supabase
      .from("applications")
      .select(`
        id,
        college_id,
        program_id,
        status,
        notes,
        application_date,
        created_at,
        colleges (
          id,
          name,
          city,
          state
        ),
        programs (
          id,
          program_name,
          duration,
          fees
        )
      `)
      .eq("user_id", student.id)
      .order("created_at", { ascending: false });

    if (queryError) {
      console.error("Student applications error:", queryError);
      setApplicationsError("Application history load nahi ho paayi.");
    } else {
      setApplications(data || []);
    }

    setApplicationsLoading(false);
  }

  const filteredStudents = students.filter((student) => {
    const searchText = search.toLowerCase();

    return [
      student.full_name,
      student.city,
      student.preferred_course,
    ].some((value) => value?.toLowerCase().includes(searchText));
  });

  function formatDate(date) {
    return date
      ? new Date(date).toLocaleDateString("en-IN")
      : "—";
  }

  return (
    <section className="admin-student-management">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">ADMINISTRATION</span>
          <h1>Student Management</h1>
          <p>View registered students and their application history.</p>
        </div>
      </div>

      <div className="admin-student-toolbar">
        <div>
          <strong>{students.length.toLocaleString("en-IN")}</strong>
          <span> Registered Students</span>
        </div>

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, city or course..."
          aria-label="Search students"
        />
      </div>

      {loading ? (
        <div className="admin-student-empty">Loading students...</div>
      ) : error ? (
        <div className="admin-student-empty">{error}</div>
      ) : filteredStudents.length === 0 ? (
        <div className="admin-student-empty">
          {search ? "No matching students found." : "No students registered yet."}
        </div>
      ) : (
        <>
          <div className="admin-student-table-wrap">
            <table className="admin-student-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>City</th>
                  <th>Preferred Course</th>
                  <th>Registration Date</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td>{student.full_name || "Name not provided"}</td>
                    <td>{student.city || "—"}</td>
                    <td>{student.preferred_course || "—"}</td>
                    <td>{formatDate(student.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="admin-student-view-button"
                        onClick={() => openStudentDetails(student)}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="admin-student-mobile-list">
            {filteredStudents.map((student) => (
              <article className="admin-student-mobile-card" key={student.id}>
                <h3>{student.full_name || "Name not provided"}</h3>
                <div>
                  <span>City</span>
                  <strong>{student.city || "Not provided"}</strong>
                </div>
                <div>
                  <span>Preferred Course</span>
                  <strong>{student.preferred_course || "Not provided"}</strong>
                </div>
                <div>
                  <span>Registered</span>
                  <strong>{formatDate(student.created_at)}</strong>
                </div>
                <button
                  type="button"
                  className="admin-student-view-button"
                  onClick={() => openStudentDetails(student)}
                >
                  View Details
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      {selectedStudent && (
        <div
          className="admin-student-details-overlay"
          onClick={() => setSelectedStudent(null)}
        >
          <section
            className="admin-student-details-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-student-details-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-student-details-heading">
              <div>
                <span className="admin-eyebrow">STUDENT PROFILE</span>
                <h2 id="admin-student-details-title">
                  {selectedStudent.full_name || "Student Details"}
                </h2>
              </div>
              <button
                type="button"
                className="admin-student-close-button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close student details"
              >
                ×
              </button>
            </div>

            <div className="admin-student-profile-info">
              <div>
                <span>City</span>
                <strong>{selectedStudent.city || "Not provided"}</strong>
              </div>
              <div>
                <span>Preferred Course</span>
                <strong>{selectedStudent.preferred_course || "Not provided"}</strong>
              </div>
              <div>
                <span>Registration Date</span>
                <strong>{formatDate(selectedStudent.created_at)}</strong>
              </div>
            </div>

            <div className="admin-student-applications-heading">
              <h3>Application History</h3>
              <span>{applications.length} Applications</span>
            </div>

            {applicationsLoading ? (
              <div className="admin-student-empty">
                Loading application history...
              </div>
            ) : applicationsError ? (
              <div className="admin-student-empty">
                {applicationsError}
              </div>
            ) : applications.length === 0 ? (
              <div className="admin-student-empty">
                This student has not added any applications yet.
              </div>
            ) : (
              <div className="admin-student-application-list">
                {applications.map((application) => (
                  <article
                    className="admin-student-application-card"
                    key={application.id}
                  >
                    <div className="admin-student-application-top">
                      <h4>
                        {application.colleges?.name || "College unavailable"}
                      </h4>
                      <span>
                        {application.status || "Planning"}
                      </span>
                    </div>

                    <p>
                      {application.programs?.program_name ||
                        "Program not specified"}
                    </p>

                    <div className="admin-student-application-meta">
                      <span>
                        Location:{" "}
                        {[
                          application.colleges?.city,
                          application.colleges?.state,
                        ].filter(Boolean).join(", ") || "—"}
                      </span>
                      <span>
                        Duration: {application.programs?.duration || "—"}
                      </span>
                      <span>
                        Application Date: {formatDate(application.application_date)}
                      </span>
                    </div>

                    {application.notes && (
                      <p className="admin-student-application-notes">
                        <strong>Notes:</strong> {application.notes}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
