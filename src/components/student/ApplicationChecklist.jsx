import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { useLanguage } from "../../i18n/useLanguage";

// Generic steps only. Nothing here claims facts about a specific college.
const DEFAULT_STEPS = [
  "Check eligibility on the official website",
  "Keep mark sheets and ID proofs ready",
  "Fill the application form",
  "Pay the application fee (if any)",
  "Upload the required documents",
  "Submit and save the acknowledgement",
  "Note the exam, counselling or interview dates",
];

const COLUMNS = "id, label, is_done, sort_order";

export default function ApplicationChecklist({ applicationId }) {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newLabel, setNewLabel] = useState("");

  async function loadItems() {
    setLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("application_checklist_items")
      .select(COLUMNS)
      .eq("application_id", applicationId)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });

    if (loadError) {
      setError(loadError.message || "Checklist could not be loaded.");
    } else {
      setItems(data || []);
      setLoaded(true);
    }

    setLoading(false);
  }

  function handleToggle(event) {
    if (event.currentTarget.open && !loaded && !loading) {
      loadItems();
    }
  }

  async function insertItems(labels) {
    setBusy(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please log in first.");

      const start = items.length
        ? Math.max(...items.map((item) => item.sort_order || 0)) + 1
        : 0;

      const { data, error: insertError } = await supabase
        .from("application_checklist_items")
        .insert(
          labels.map((label, index) => ({
            application_id: applicationId,
            user_id: user.id,
            label,
            sort_order: start + index,
          }))
        )
        .select(COLUMNS);

      if (insertError) throw insertError;

      setItems((previous) =>
        [...previous, ...(data || [])].sort(
          (a, b) => (a.sort_order || 0) - (b.sort_order || 0)
        )
      );
    } catch (insertError) {
      setError(insertError.message || "Checklist could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  async function addCustomItem(event) {
    event.preventDefault();
    const label = newLabel.trim().slice(0, 120);
    if (!label) return;

    await insertItems([label]);
    setNewLabel("");
  }

  async function toggleItem(item) {
    setBusy(true);
    setError("");

    const { error: updateError } = await supabase
      .from("application_checklist_items")
      .update({ is_done: !item.is_done })
      .eq("id", item.id);

    if (updateError) {
      setError(updateError.message || "Checklist could not be updated.");
    } else {
      setItems((previous) =>
        previous.map((entry) =>
          entry.id === item.id ? { ...entry, is_done: !entry.is_done } : entry
        )
      );
    }

    setBusy(false);
  }

  async function removeItem(item) {
    setBusy(true);
    setError("");

    const { error: deleteError } = await supabase
      .from("application_checklist_items")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(deleteError.message || "Checklist could not be updated.");
    } else {
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
    }

    setBusy(false);
  }

  const doneCount = items.filter((item) => item.is_done).length;
  const percent = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <details
      onToggle={handleToggle}
      style={{
        marginTop: "14px",
        padding: "10px 12px",
        border: "1px solid #e5e7eb",
        borderRadius: "10px",
        background: "#fff",
      }}
    >
      <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "14px" }}>
        ✅ {t("checklist.title")}
        {loaded && items.length > 0
          ? ` · ${doneCount}/${items.length} ${t("checklist.done")}`
          : ""}
      </summary>

      <div style={{ marginTop: "12px" }}>
        {loading && <p style={{ margin: 0, fontSize: "13px" }}>{t("checklist.loading")}</p>}

        {error && (
          <p role="alert" style={{ margin: "0 0 8px", color: "#b91c1c", fontSize: "13px" }}>
            {error}
          </p>
        )}

        {loaded && items.length > 0 && (
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            style={{
              height: "8px",
              borderRadius: "999px",
              background: "#e5e7eb",
              overflow: "hidden",
              marginBottom: "10px",
            }}
          >
            <div style={{ width: `${percent}%`, height: "100%", background: "#17643c" }} />
          </div>
        )}

        {loaded && items.length === 0 && (
          <div style={{ marginBottom: "10px" }}>
            <p style={{ margin: "0 0 8px", fontSize: "13px", color: "#6b7280" }}>
              {t("checklist.empty")}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => insertItems(DEFAULT_STEPS)}
              style={{
                border: "none",
                background: "#17643c",
                color: "#fff",
                borderRadius: "8px",
                padding: "8px 12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {t("checklist.addDefault")}
            </button>
          </div>
        )}

        {items.length > 0 && (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "8px" }}>
            {items.map((item) => (
              <li
                key={item.id}
                style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(item.is_done)}
                  disabled={busy}
                  onChange={() => toggleItem(item)}
                  aria-label={item.label}
                />
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    overflowWrap: "anywhere",
                    textDecoration: item.is_done ? "line-through" : "none",
                    color: item.is_done ? "#6b7280" : "inherit",
                  }}
                >
                  {item.label}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeItem(item)}
                  aria-label={`${t("checklist.remove")}: ${item.label}`}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#b91c1c",
                    cursor: "pointer",
                    fontSize: "13px",
                  }}
                >
                  {t("checklist.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}

        {loaded && (
          <form
            onSubmit={addCustomItem}
            style={{ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }}
          >
            <input
              type="text"
              value={newLabel}
              maxLength={120}
              onChange={(event) => setNewLabel(event.target.value)}
              placeholder={t("checklist.addPlaceholder")}
              aria-label={t("checklist.addPlaceholder")}
              style={{
                flex: "1 1 180px",
                minWidth: 0,
                padding: "8px 10px",
                border: "1px solid #d1d5db",
                borderRadius: "8px",
                font: "inherit",
              }}
            />
            <button
              type="submit"
              disabled={busy || !newLabel.trim()}
              style={{
                border: "1px solid #d1d5db",
                background: "#fff",
                borderRadius: "8px",
                padding: "8px 12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {t("checklist.add")}
            </button>
          </form>
        )}
      </div>
    </details>
  );
}
