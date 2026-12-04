import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const emptyForm = {
  college_id: "",
  title: "",
  date: "",
  description: "",
  source_url: "",
  verification_status: "unverified",
};

export default function ImportantDatesManagement() {
  const [dates, setDates] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    const [datesResult, collegesResult] = await Promise.all([
      supabase
        .from("important_dates")
        .select("*, colleges(name)")
        .order("date", { ascending: true }),
      supabase.from("colleges").select("id, name").order("name"),
    ]);

    if (datesResult.error) {
      setError(datesResult.error.message);
    } else {
      setDates(datesResult.data || []);
    }

    if (collegesResult.error) {
      setError((previous) =>
        previous
          ? `${previous} ${collegesResult.error.message}`
          : collegesResult.error.message
      );
    } else {
      setColleges(collegesResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function fetchData() {
      const [datesResult, collegesResult] = await Promise.all([
        supabase
          .from("important_dates")
          .select("*, colleges(name)")
          .order("date", { ascending: true }),
        supabase.from("colleges").select("id, name").order("name"),
      ]);

      if (!active) return;

      if (datesResult.error) {
        setError(datesResult.error.message);
      } else {
        setDates(datesResult.data || []);
      }

      if (collegesResult.error) {
        setError((previous) =>
          previous
            ? `${previous} ${collegesResult.error.message}`
            : collegesResult.error.message
        );
      } else {
        setColleges(collegesResult.data || []);
      }

      setLoading(false);
    }

    fetchData().catch((fetchError) => {
      if (!active) return;
      setError(fetchError.message || "Could not load important dates.");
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

  function openEditForm(item) {
    setForm({
      college_id: item.college_id ?? "",
      title: item.title ?? "",
      date: item.date ?? "",
      description: item.description ?? "",
      source_url: item.source_url ?? "",
      verification_status: item.verification_status ?? "unverified",
    });

    setEditingId(item.id);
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
      college_id: form.college_id ? Number(form.college_id) : null,
      title: form.title.trim(),
      date: form.date,
      description: form.description.trim() || null,
      source_url: form.source_url.trim() || null,
      verification_status: form.verification_status || null,
      updated_at: new Date().toISOString(),
    };

    try {
      const result = editingId
        ? await supabase
            .from("important_dates")
            .update(payload)
            .eq("id", editingId)
        : await supabase.from("important_dates").insert(payload);

      if (result.error) throw result.error;

      setFormOpen(false);
      setMessage(
        editingId
          ? "Important date updated successfully."
          : "Important date added successfully."
      );

      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Could not save important date.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Delete "${item.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("important_dates")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Important date deleted successfully.");
    await loadData();
  }

  const filteredDates = dates.filter((item) =>
    [
      item.title,
      item.description,
      item.verification_status,
      item.colleges?.name,
      item.date,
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
          <h1>Important Dates Management</h1>
          <p>Add, update and manage admission deadlines and important dates.</p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={openAddForm}
        >
          + Add Important Date
        </button>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {message && <div className="admin-alert success">{message}</div>}

      {formOpen && (
        <form className="admin-college-form" onSubmit={handleSubmit}>
          <div className="admin-form-heading">
            <h2>{editingId ? "Edit Important Date" : "Add New Important Date"}</h2>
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
              <span>College (Optional)</span>
              <select
                name="college_id"
                value={form.college_id}
                onChange={updateField}
              >
                <option value="">General / Not linked to a college</option>
                {colleges.map((college) => (
                  <option key={college.id} value={college.id}>
                    {college.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-form-field">
              <span>Title *</span>
              <input
                name="title"
                value={form.title}
                onChange={updateField}
                required
              />
            </label>

            <label className="admin-form-field">
              <span>Date *</span>
              <input
                type="date"
                name="date"
                value={form.date}
                onChange={updateField}
                required
              />
            </label>

            <label className="admin-form-field">
              <span>Verification Source URL</span>
              <input
                type="url"
                name="source_url"
                value={form.source_url}
                onChange={updateField}
                placeholder="https://"
              />
            </label>

            <label className="admin-form-field">
              <span>Verification Status</span>
              <select
                name="verification_status"
                value={form.verification_status}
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
                value={form.description}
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
                ? "Update Important Date"
                : "Save Important Date"}
          </button>
        </form>
      )}

      <div className="admin-college-toolbar">
        <input
          type="search"
          placeholder="Search title, college or date..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <span>{filteredDates.length} Important Dates</span>
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>College</th>
              <th>Date</th>
              <th>Verification</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5">Loading important dates...</td>
              </tr>
            ) : filteredDates.length === 0 ? (
              <tr>
                <td colSpan="5">No important dates found.</td>
              </tr>
            ) : (
              filteredDates.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.title}</strong>
                    <small>{item.description || "No description"}</small>
                  </td>
                  <td>{item.colleges?.name || "General"}</td>
                  <td>{item.date}</td>
                  <td>
                    <span className="admin-status">
                      {item.verification_status || "Unverified"}
                    </span>
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="delete"
                        onClick={() => handleDelete(item)}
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
