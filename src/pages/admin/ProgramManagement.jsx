import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const emptyForm = {
  college_id: "",
  program_name: "",
  duration: "",
  fees: "",
  eligibility: "",
  admission_status: "",
  application_url: "",
  academic_data_verified_at: "",
  source_url: "",
};

export default function ProgramManagement() {
  const [programs, setPrograms] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadPrograms() {
    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("programs")
      .select("*")
      .order("program_name", { ascending: true });

    if (loadError) {
      setError(loadError.message);
    } else {
      setPrograms(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function fetchData() {
      const [programResult, collegeResult] = await Promise.all([
        supabase
          .from("programs")
          .select("*")
          .order("program_name", { ascending: true }),
        supabase
          .from("colleges")
          .select("id, name")
          .order("name", { ascending: true }),
      ]);

      if (!active) return;

      if (programResult.error) {
        setError(programResult.error.message);
      } else {
        setPrograms(programResult.data || []);
      }

      if (collegeResult.error) {
        setError(collegeResult.error.message);
      } else {
        setColleges(collegeResult.data || []);
      }

      setLoading(false);
    }

    fetchData().catch((fetchError) => {
      if (!active) return;
      setError(fetchError.message || "Could not load programs.");
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  function openAddForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function openEditForm(program) {
    setForm({
      ...emptyForm,
      ...Object.fromEntries(
        Object.keys(emptyForm).map((key) => [
          key,
          program[key] ?? emptyForm[key],
        ])
      ),
      college_id: String(program.college_id),
    });

    setEditingId(program.id);
    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      ...form,
      college_id: Number(form.college_id),
    };

    Object.keys(payload).forEach((key) => {
      if (typeof payload[key] === "string") {
        payload[key] = payload[key].trim() || null;
      }
    });

    try {
      const result = editingId
        ? await supabase
            .from("programs")
            .update(payload)
            .eq("id", editingId)
        : await supabase.from("programs").insert(payload);

      if (result.error) throw result.error;

      setFormOpen(false);
      setMessage(
        editingId
          ? "Program updated successfully."
          : "Program added successfully."
      );

      await loadPrograms();
    } catch (saveError) {
      setError(saveError.message || "Could not save program.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(program) {
    const confirmed = window.confirm(
      `Delete "${program.program_name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("programs")
      .delete()
      .eq("id", program.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Program deleted successfully.");
    await loadPrograms();
  }

  const collegeNames = new Map(
    colleges.map((college) => [String(college.id), college.name])
  );

  const filteredPrograms = programs.filter((program) => {
    const collegeName = collegeNames.get(String(program.college_id)) || "";
    const matchesSearch = [
      program.program_name,
      collegeName,
      program.eligibility,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesCollege =
      !collegeFilter || String(program.college_id) === collegeFilter;

    return matchesSearch && matchesCollege;
  });

  return (
    <section className="admin-dashboard admin-college-management">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">DATA MANAGEMENT</span>
          <h1>Program Management</h1>
          <p>Add, update and manage college programs.</p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={openAddForm}
        >
          + Add Program
        </button>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {message && <div className="admin-alert success">{message}</div>}

      {formOpen && (
        <form className="admin-college-form" onSubmit={handleSubmit}>
          <div className="admin-form-heading">
            <h2>{editingId ? "Edit Program" : "Add New Program"}</h2>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </button>
          </div>

          <div className="admin-form-grid">
            <label className="admin-form-field">
              <span>College *</span>
              <select
                name="college_id"
                value={form.college_id}
                onChange={updateField}
                required
              >
                <option value="">Select college</option>
                {colleges.map((college) => (
                  <option key={college.id} value={college.id}>
                    {college.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-form-field">
              <span>Program Name *</span>
              <input
                name="program_name"
                value={form.program_name}
                onChange={updateField}
                required
              />
            </label>

            {[
              ["duration", "Duration"],
              ["fees", "Fees"],
              ["eligibility", "Eligibility"],
              ["admission_status", "Admission Status"],
              ["application_url", "Application URL"],
              ["source_url", "Verification Source URL"],
            ].map(([name, label]) => (
              <label className="admin-form-field" key={name}>
                <span>{label}</span>
                <input
                  name={name}
                  value={form[name] ?? ""}
                  onChange={updateField}
                />
              </label>
            ))}

            <label className="admin-form-field">
              <span>Academic Data Verified At</span>
              <input
                type="date"
                name="academic_data_verified_at"
                value={form.academic_data_verified_at ?? ""}
                onChange={updateField}
              />
            </label>
          </div>

          <button
            type="submit"
            className="admin-primary-button"
            disabled={saving}
          >
            {saving
              ? "Saving..."
              : editingId
                ? "Update Program"
                : "Save Program"}
          </button>
        </form>
      )}

      <div className="admin-college-toolbar">
        <input
          type="search"
          placeholder="Search programs or colleges..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={collegeFilter}
          onChange={(event) => setCollegeFilter(event.target.value)}
          aria-label="Filter by college"
        >
          <option value="">All Colleges</option>
          {colleges.map((college) => (
            <option key={college.id} value={college.id}>
              {college.name}
            </option>
          ))}
        </select>

        <span>{filteredPrograms.length} Programs</span>
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>Program</th>
              <th>College</th>
              <th>Duration</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="4">Loading programs...</td>
              </tr>
            ) : filteredPrograms.length === 0 ? (
              <tr>
                <td colSpan="4">No programs found.</td>
              </tr>
            ) : (
              filteredPrograms.map((program) => (
                <tr key={program.id}>
                  <td>
                    <strong>{program.program_name}</strong>
                    <small>{program.eligibility || "Eligibility not specified"}</small>
                  </td>
                  <td>
                    {collegeNames.get(String(program.college_id)) || "Unknown"}
                  </td>
                  <td>{program.duration || "—"}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        onClick={() => openEditForm(program)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="delete"
                        onClick={() => handleDelete(program)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
