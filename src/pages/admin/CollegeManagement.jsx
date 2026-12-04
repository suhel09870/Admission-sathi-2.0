import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const emptyForm = {
  name: "",
  city: "",
  state: "",
  category: "",
  institution_type: "",
  ownership: "",
  official_website: "",
  application_url: "",
  description: "",
  verification_status: "unverified",
  source_url: "",
};

export default function CollegeManagement() {
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadColleges() {
    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("colleges")
      .select("*")
      .order("name", { ascending: true });

    if (loadError) {
      setError(loadError.message);
    } else {
      setColleges(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function fetchColleges() {
      const { data, error: loadError } = await supabase
        .from("colleges")
        .select("*")
        .order("name", { ascending: true });

      if (!active) return;

      if (loadError) {
        setError(loadError.message);
      } else {
        setColleges(data || []);
      }

      setLoading(false);
    }

    fetchColleges().catch((loadError) => {
      if (!active) return;
      setError(loadError.message || "Could not load colleges.");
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

  function openEditForm(college) {
    setForm({
      ...emptyForm,
      ...Object.fromEntries(
        Object.keys(emptyForm).map((key) => [
          key,
          college[key] ?? emptyForm[key],
        ])
      ),
    });
    setEditingId(college.id);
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

    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        typeof value === "string" && value.trim() === ""
          ? null
          : typeof value === "string"
            ? value.trim()
            : value,
      ])
    );

    try {
      const result = editingId
        ? await supabase
            .from("colleges")
            .update(payload)
            .eq("id", editingId)
        : await supabase.from("colleges").insert(payload);

      if (result.error) throw result.error;

      setFormOpen(false);
      setMessage(
        editingId
          ? "College updated successfully."
          : "College added successfully."
      );

      await loadColleges();
    } catch (saveError) {
      setError(saveError.message || "Could not save college.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(college) {
    const confirmed = window.confirm(
      `Delete "${college.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("colleges")
      .delete()
      .eq("id", college.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("College deleted successfully.");
    await loadColleges();
  }

  const filteredColleges = colleges.filter((college) =>
    [
      college.name,
      college.city,
      college.state,
      college.category,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <section className="admin-dashboard admin-college-management">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">DATA MANAGEMENT</span>
          <h1>College Management</h1>
          <p>Add, update and manage college information.</p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={openAddForm}
        >
          + Add College
        </button>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {message && <div className="admin-alert success">{message}</div>}

      {formOpen && (
        <form className="admin-college-form" onSubmit={handleSubmit}>
          <div className="admin-form-heading">
            <h2>{editingId ? "Edit College" : "Add New College"}</h2>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </button>
          </div>

          <div className="admin-form-grid">
            {[
              ["name", "College Name", true],
              ["city", "City"],
              ["state", "State"],
              ["category", "Category"],
              ["institution_type", "Institution Type"],
              ["ownership", "Ownership"],
              ["official_website", "Official Website"],
              ["application_url", "Application URL"],
              ["source_url", "Verification Source URL"],
            ].map(([name, label, required]) => (
              <label className="admin-form-field" key={name}>
                <span>{label}{required ? " *" : ""}</span>
                <input
                  name={name}
                  value={form[name] ?? ""}
                  onChange={updateField}
                  required={Boolean(required)}
                  type="text"
                />
              </label>
            ))}

            <label className="admin-form-field">
              <span>Verification Status</span>
              <select
                name="verification_status"
                value={form.verification_status ?? ""}
                onChange={updateField}
              >
                <option value="verified">Verified</option>
                <option value="pending">Pending</option>
                <option value="unverified">Unverified</option>
              </select>
            </label>

            <label className="admin-form-field admin-form-full">
              <span>Description</span>
              <textarea
                name="description"
                rows="4"
                value={form.description ?? ""}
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
                ? "Update College"
                : "Save College"}
          </button>
        </form>
      )}

      <div className="admin-college-toolbar">
        <input
          type="search"
          placeholder="Search by college, city, state..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <span>{filteredColleges.length} Colleges</span>
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>College</th>
              <th>Location</th>
              <th>Verification</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="4">Loading colleges...</td>
              </tr>
            ) : filteredColleges.length === 0 ? (
              <tr>
                <td colSpan="4">No colleges found.</td>
              </tr>
            ) : (
              filteredColleges.map((college) => (
                <tr key={college.id}>
                  <td>
                    <strong>{college.name}</strong>
                    <small>{college.category || "College"}</small>
                  </td>
                  <td>
                    {[college.city, college.state]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </td>
                  <td>
                    <span className="admin-status">
                      {college.verification_status || "Not specified"}
                    </span>
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        onClick={() => openEditForm(college)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="delete"
                        onClick={() => handleDelete(college)}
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
