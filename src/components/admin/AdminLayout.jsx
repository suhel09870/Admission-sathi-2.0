import { useCallback, useEffect, useState } from "react";
import {
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { supabase } from "../../lib/supabase";

const adminLinks = [
  { label: "Dashboard", path: "/admin" },
  { label: "Students", path: "/admin/students" },
  { label: "Applications", path: "/admin/applications" },
  { label: "Colleges", path: "/admin/colleges" },
  { label: "Programs", path: "/admin/programs" },
  { label: "Scholarships", path: "/admin/scholarships" },
  { label: "Important Dates", path: "/admin/important-dates" },
];

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarState, setSidebarState] = useState({
    open: false,
    path: location.pathname,
  });

  const [adminProfile, setAdminProfile] = useState({
    name: "Admin",
    email: "",
    avatarUrl: "",
    phone: "",
    city: "",
    preferredCourse: "",
  });

  const [profileOpen, setProfileOpen] = useState(false);
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoMessage, setPhotoMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const sidebarOpen =
    sidebarState.open && sidebarState.path === location.pathname;

  const setSidebarOpen = useCallback((open) => {
    setSidebarState({
      open,
      path: location.pathname,
    });
  }, [location.pathname]);

  const loadAdminProfile = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, avatar_url, phone, city, preferred_course")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      let signedAvatarUrl = "";

      if (data?.avatar_url) {
        const { data: signedData, error: signedError } = await supabase.storage
          .from("admin-avatars")
          .createSignedUrl(data.avatar_url, 3600);

        if (signedError) throw signedError;
        signedAvatarUrl = signedData?.signedUrl || "";
      }

      setAdminProfile({
        name:
          data?.full_name?.trim() ||
          user.user_metadata?.full_name?.trim() ||
          "Admin",
        email: user.email || "",
        avatarUrl: signedAvatarUrl,
        phone: data?.phone || "",
        city: data?.city || "",
        preferredCourse: data?.preferred_course || "",
      });
    } catch (error) {
      console.error("Admin profile load error:", error);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      await loadAdminProfile();
      if (!isMounted) return;
    }

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [loadAdminProfile]);

  async function handlePhotoUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setPhotoMessage("Only JPG, PNG and WEBP photos are allowed.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setPhotoMessage("Photo size must be 2 MB or less.");
      return;
    }

    setUploading(true);
    setPhotoMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please log in again.");
      }

      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (roleError || roleData?.role !== "admin") {
        throw new Error("Only admins can change this photo.");
      }

      const filePath = `${user.id}/avatar`;

      const { error: uploadError } = await supabase.storage
        .from("admin-avatars")
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type,
          cacheControl: "3600",
        });

      if (uploadError) throw uploadError;

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .update({ avatar_url: filePath })
        .eq("id", user.id)
        .select("id")
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profileData) {
        throw new Error("Profile record not found. Photo was uploaded but profile could not be updated.");
      }

      const { data: signedData, error: signedError } =
        await supabase.storage
          .from("admin-avatars")
          .createSignedUrl(filePath, 3600);

      if (signedError) throw signedError;

      setAdminProfile((current) => ({
        ...current,
        avatarUrl: signedData.signedUrl,
      }));

      setPhotoMessage("Profile photo updated successfully.");
    } catch (error) {
      console.error("Admin photo upload error:", error);
      setPhotoMessage(error.message || "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        setProfileOpen(false);
        setImagePreviewOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [setSidebarOpen]);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setSidebarOpen(false);
      navigate("/admin-login", { replace: true });
    } catch (error) {
      console.error("Admin logout error:", error);
      setLogoutError(error.message || "Logout failed. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="admin-layout">
      <button
        type="button"
        className="admin-menu-toggle"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label={sidebarOpen ? "Close admin menu" : "Open admin menu"}
        aria-expanded={sidebarOpen}
        aria-controls="admin-sidebar"
      >
        {sidebarOpen ? "✕" : "☰"}
      </button>

      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          onClick={closeSidebar}
          aria-label="Close admin menu"
        />
      )}

      <aside
        id="admin-sidebar"
        className={`admin-sidebar${sidebarOpen ? " is-open" : ""}`}
        aria-hidden={!sidebarOpen}
      >
        <div className="admin-brand">
          <strong>Admission Saathi</strong>
          <span>Admin Panel</span>
        </div>

        <div className="admin-profile-card">
          <button
            type="button"
            className="admin-profile-avatar admin-profile-avatar-button"
            onClick={() => setProfileOpen(true)}
            aria-label="View full admin profile"
          >
            {adminProfile.avatarUrl ? (
              <img
                src={adminProfile.avatarUrl}
                alt={`${adminProfile.name} profile`}
              />
            ) : (
              adminProfile.name.charAt(0).toUpperCase()
            )}
          </button>

          <div className="admin-profile-info">
            <button
              type="button"
              className="admin-profile-name-button"
              onClick={() => setProfileOpen(true)}
            >
              {adminProfile.name}
            </button>
            <span>{adminProfile.email}</span>
            <span className="admin-role-badge">
              ADMINISTRATOR
            </span>

            <label className="admin-photo-upload">
              {uploading ? "Uploading..." : "Change Photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                disabled={uploading}
              />
            </label>
          </div>
        </div>

        {photoMessage && (
          <p className="admin-photo-message" role="status">
            {photoMessage}
          </p>
        )}

        <nav className="admin-navigation" aria-label="Admin navigation">
          {adminLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === "/admin"}
              onClick={closeSidebar}
              tabIndex={sidebarOpen ? 0 : -1}
              className={({ isActive }) =>
                isActive ? "admin-nav-link active" : "admin-nav-link"
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        {logoutError && (
          <p className="dashboard-logout-error" role="alert">
            {logoutError}
          </p>
        )}

        <button
          type="button"
          className="admin-logout"
          onClick={handleLogout}
          disabled={loggingOut}
          aria-busy={loggingOut}
          tabIndex={sidebarOpen ? 0 : -1}
        >
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </aside>

      {profileOpen && (
        <div
          className="admin-profile-modal-backdrop"
          onClick={() => setProfileOpen(false)}
        >
          <section
            className="admin-profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-profile-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="admin-profile-modal-close"
              onClick={() => setProfileOpen(false)}
              aria-label="Close profile"
            >
              ×
            </button>

            <button
              type="button"
              className="admin-profile-modal-photo admin-profile-modal-photo-button"
              onClick={() => {
                if (adminProfile.avatarUrl) {
                  setImagePreviewOpen(true);
                }
              }}
              aria-label="Open full-size profile photo"
              disabled={!adminProfile.avatarUrl}
            >
              {adminProfile.avatarUrl ? (
                <img
                  src={adminProfile.avatarUrl}
                  alt={`${adminProfile.name} full profile`}
                />
              ) : (
                adminProfile.name.charAt(0).toUpperCase()
              )}
            </button>

            <h2 id="admin-profile-modal-title">
              {adminProfile.name}
            </h2>

            <span className="admin-profile-modal-role">
              ADMINISTRATOR
            </span>

            <div className="admin-profile-details">
              <div>
                <span>Email</span>
                <strong>{adminProfile.email || "Not provided"}</strong>
              </div>
              <div>
                <span>Phone</span>
                <strong>{adminProfile.phone || "Not provided"}</strong>
              </div>
              <div>
                <span>City</span>
                <strong>{adminProfile.city || "Not provided"}</strong>
              </div>
              <div>
                <span>Preferred Course</span>
                <strong>{adminProfile.preferredCourse || "Not provided"}</strong>
              </div>
            </div>

            {photoMessage && (
              <p className="admin-photo-message" role="status">
                {photoMessage}
              </p>
            )}

            <label className="admin-profile-modal-upload">
              {uploading ? "Uploading..." : "Change Profile Photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                disabled={uploading}
              />
            </label>
          </section>
        </div>
      )}

      {imagePreviewOpen && adminProfile.avatarUrl && (
        <div
          className="admin-image-preview-backdrop"
          onClick={() => setImagePreviewOpen(false)}
          role="presentation"
        >
          <button
            type="button"
            className="admin-image-preview-close"
            onClick={() => setImagePreviewOpen(false)}
            aria-label="Close image preview"
          >
            ×
          </button>
          <img
            className="admin-image-preview-image"
            src={adminProfile.avatarUrl}
            alt={`${adminProfile.name} profile photo enlarged`}
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}

      <main className="admin-main">
        {children}
      </main>
    </div>
  );
}
