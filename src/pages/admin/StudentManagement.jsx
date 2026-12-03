import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function StudentManagement() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const filteredStudents = students.filter((student) => {
    const searchText = search.toLowerCase();

    return [
      student.full_name,
      student.city,
      student.preferred_course,
    ].some((value) => value?.toLowerCase().includes(searchText));
  });

  return (
    <section className="admin-student-management">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">ADMINISTRATION</span>
          <h1>Student Management</h1>
          <p>View and manage registered student information.</p>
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
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td>{student.full_name || "Name not provided"}</td>
                    <td>{student.city || "—"}</td>
                    <td>{student.preferred_course || "—"}</td>
                    <td>
                      {student.created_at
                        ? new Date(student.created_at).toLocaleDateString("en-IN")
                        : "—"}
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
                  <strong>
                    {student.created_at
                      ? new Date(student.created_at).toLocaleDateString("en-IN")
                      : "Date unavailable"}
                  </strong>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
