import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const emptyForm = {
  title: "",
  provider: "",
  description: "",
  eligibility: "",
  amount: "",
  application_deadline: "",
  application_url: "",
  source_url: "",
  verification_status: "unverified",
};

export default function ScholarshipManagement() {
  const [scholarships, setScholarships] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadScholarships() {
    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("scholarships")
      .select("*")
      .order("application_deadline", {
        ascending: true,
        nullsFirst: false,
      });

    if (loadError) {
      setError(loadError.message);
    } else {
      setScholarships(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function fetchScholarships() {
      const { data, error: loadError } = await supabase
        .from("scholarships")
        .select("*")
        .order("application_deadline", {
          ascending: true,
          nullsFirst: false,
        });

      if (!active) return;

      if (loadError) {
        setError(loadError.message);
      } else {
        setScholarships(data || []);
      }

      setLoading(false);
    }

    fetchScholarships().catch((fetchError) => {
      if (!active) return;
      setError(fetchError.message || "Could not load scholarships.");
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  function openAddForm() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
    setMessage("");
    setFormOpen(true);
  }

  function openEditForm(scholarship) {
    setForm({
      ...emptyForm,
      ...Object.fromEntries(
        Object.keys(emptyForm).map((key) => [
          key,
          scholarship[key] ?? emptyForm[key],
        ])
      ),
    });

    setEditingId(scholarship.id);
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

    const payload = { ...form };

    Object.keys(payload).forEach((key) => {
      if (typeof payload[key] === "string") {
        payload[key] = payload[key].trim() || null;
      }
    });

    try {
      const result = editingId
        ? await supabase
            .from("scholarships")
            .update(payload)
            .eq("id", editingId)
        : await supabase.from("scholarships").insert(payload);

      if (result.error) throw result.error;

      setFormOpen(false);
      setMessage(
        editingId
          ? "Scholarship updated successfully."
          : "Scholarship added successfully."
      );

      await loadScholarships();
    } catch (saveError) {
      setError(saveError.message || "Could not save scholarship.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(scholarship) {
    const confirmed = window.confirm(
      `Delete "${scholarship.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("scholarships")
      .delete()
      .eq("id", scholarship.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Scholarship deleted successfully.");
    await loadScholarships();
  }

  const filteredScholarships = scholarships.filter((scholarship) =>
    [
      scholarship.title,
      scholarship.provider,
      scholarship.eligibility,
      scholarship.verification_status,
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
          <h1>Scholarship Management</h1>
          <p>Add, update and manage student scholarships.</p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={openAddForm}
        >
          + Add Scholarship
        </button>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {message && <div className="admin-alert success">{message}</div>}

      {formOpen && (
        <form className="admin-college-form" onSubmit={handleSubmit}>
          <div className="admin-form-heading">
            <h2>{editingId ? "Edit Scholarship" : "Add New Scholarship"}</h2>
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
              <span>Scholarship Title *</span>
              <input
                name="title"
                value={form.title}
                onChange={updateField}
                required
              />
            </label>

            <label className="admin-form-field">
              <span>Provider</span>
              <input
                name="provider"
                value={form.provider}
                onChange={updateField}
              />
            </label>

            <label className="admin-form-field">
              <span>Amount</span>
              <input
                name="amount"
                value={form.amount}
                onChange={updateField}
                placeholder="e.g. Up to ₹50,000"
              />
            </label>

            <label className="admin-form-field">
              <span>Application Deadline</span>
              <input
                type="date"
                name="application_deadline"
                value={form.application_deadline ?? ""}
                onChange={updateField}
              />
            </label>

            <label className="admin-form-field">
              <span>Application URL</span>
              <input
                type="url"
                name="application_url"
                value={form.application_url ?? ""}
                onChange={updateField}
                placeholder="https://"
              />
            </label>

            <label className="admin-form-field">
              <span>Verification Source URL</span>
              <input
                type="url"
                name="source_url"
                value={form.source_url ?? ""}
                onChange={updateField}
                placeholder="https://"
              />
            </label>

            <label className="admin-form-field">
              <span>Verification Status</span>
              <select
                name="verification_status"
                value={form.verification_status ?? "unverified"}
                onChange={updateField}
              >
                <option value="verified">Verified</option>
                <option value="pending">Pending</option>
                <option value="unverified">Unverified</option>
              </select>
            </label>

            <label className="admin-form-field admin-form-full">
              <span>Eligibility</span>
              <textarea
                name="eligibility"
                rows="3"
                value={form.eligibility ?? ""}
                onChange={updateField}
              />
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
                ? "Update Scholarship"
                : "Save Scholarship"}
          </button>
        </form>
      )}

      <div className="admin-college-toolbar">
        <input
          type="search"
          placeholder="Search scholarships or providers..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <span>{filteredScholarships.length} Scholarships</span>
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>Scholarship</th>
              <th>Provider</th>
              <th>Amount</th>
              <th>Deadline</th>
              <th>Verification</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6">Loading scholarships...</td>
              </tr>
            ) : filteredScholarships.length === 0 ? (
              <tr>
                <td colSpan="6">No scholarships found.</td>
              </tr>
            ) : (
              filteredScholarships.map((scholarship) => (
                <tr key={scholarship.id}>
                  <td>
                    <strong>{scholarship.title}</strong>
                    <small>
                      {scholarship.eligibility || "Eligibility not specified"}
                    </small>
                  </td>
                  <td>{scholarship.provider || "—"}</td>
                  <td>{scholarship.amount || "—"}</td>
                  <td>{scholarship.application_deadline || "—"}</td>
                  <td>
                    <span className="admin-status">
                      {scholarship.verification_status || "Unverified"}
                    </span>
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        onClick={() => openEditForm(scholarship)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="delete"
                        onClick={() => handleDelete(scholarship)}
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
