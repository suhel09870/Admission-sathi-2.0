
import ExamDetail from "./pages/ExamDetail";
import ExamInfo from "./pages/ExamInfo";
import CourseDetail from "./pages/CourseDetail";
import ScholarshipDetail from "./pages/ScholarshipDetail.jsx";
import ImportantDates from "./pages/ImportantDates";
import MyApplications from "./pages/MyApplications";
import SavedColleges from "./pages/SavedColleges";
import { useEffect, useState } from "react";
import Footer from "./components/common/Footer";
import "./App.css";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import Header from "./components/common/Header";
import StudentLayout from "./components/student/StudentLayout";
import AdminRoute from "./components/admin/AdminRoute";
import AdminLayout from "./components/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import CollegeManagement from "./pages/admin/CollegeManagement";
import ProgramManagement from "./pages/admin/ProgramManagement";
import ScholarshipManagement from "./pages/admin/ScholarshipManagement";
import AdminLogin from "./pages/AdminLogin";
import ImportantDatesManagement from "./pages/admin/ImportantDatesManagement";
import StudentManagement from "./pages/admin/StudentManagement";
import ApplicationsManagement from "./pages/admin/ApplicationsManagement";

import Home from "./pages/Home";
import Colleges from "./pages/Colleges";
import CollegeDetail from "./pages/CollegeDetail";
import Courses from "./pages/Courses";
import Exams from "./pages/Exams";
import Scholarships from "./pages/Scholarships";
import Compare from "./pages/Compare";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import Signup from "./pages/Signup";

import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import { EligibilityChecker, AIAdmissionAssistant } from "./pages/AdmissionTools";

import { supabase } from "./lib/supabase";


function ProtectedRoute({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;

    async function checkSession() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (isMounted && !authEventReceived) setUser(session?.user || null);
      } catch (sessionError) {
        console.error("Session check error:", sessionError);
        if (isMounted && !authEventReceived) setUser(null);
      } finally {
        if (isMounted && !authEventReceived) setLoading(false);
      }
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        authEventReceived = true;
        setUser(session?.user || null);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f6f8fc",
          color: "#6b7280",
        }}
      >
        Checking your session...
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}


function ProfilePage() {
  const [user, setUser] = useState(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [preferredCourse, setPreferredCourse] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [documentMessage, setDocumentMessage] = useState("");

  const profileFields = [
    fullName,
    phone,
    city,
    preferredCourse,
  ];

  const profileCompletion = Math.round(
    (profileFields.filter((field) => field.trim()).length / 4) * 100
  );


  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) {
          if (isMounted) {
            setError("Please log in to view your profile.");
          }
          return;
        }

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select(
            "id, full_name, phone, city, preferred_course, created_at, updated_at"
          )
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!isMounted) return;

        setUser(user);
        setFullName(
          data?.full_name ||
            user.user_metadata?.full_name ||
            ""
        );
        setPhone(data?.phone || "");
        setCity(data?.city || "");
        setPreferredCourse(data?.preferred_course || "");

        await loadDocuments(user.id);
      } catch (loadError) {
        console.error("Profile load error:", loadError);
        if (isMounted) {
          setError(loadError?.message || "Profile could not be loaded.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  async function loadDocuments(userId) {
    setDocumentsLoading(true);
    setDocumentError("");

    try {
      const { data, error: listError } = await supabase.storage
        .from("student-documents")
        .list(userId, {
          limit: 100,
          sortBy: { column: "created_at", order: "desc" },
        });

      if (listError) throw listError;

      setDocuments(
        (data || []).filter((file) => file.name && file.id).map((file) => ({
          ...file,
          path: `${userId}/${file.name}`,
        }))
      );
    } catch (loadError) {
      console.error("Document load error:", loadError);
      setDocumentError(loadError.message || "Documents could not be loaded.");
    } finally {
      setDocumentsLoading(false);
    }
  }

  async function handleDocumentUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || !user) return;

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setDocumentError("Only PDF, JPG, PNG and WEBP files are allowed.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setDocumentError("File size must not exceed 5 MB.");
      return;
    }

    setUploading(true);
    setDocumentError("");
    setDocumentMessage("");

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${user.id}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("student-documents")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      await loadDocuments(user.id);
      setDocumentMessage("Document uploaded successfully.");
    } catch (uploadError) {
      console.error("Document upload error:", uploadError);
      setDocumentError(uploadError.message || "Document upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleViewDocument(filePath, download = false) {
    setDocumentError("");

    try {
      const { data, error: urlError } = await supabase.storage
        .from("student-documents")
        .createSignedUrl(filePath, 60, { download });

      if (urlError) throw urlError;
      if (!data?.signedUrl) {
        throw new Error("A secure document link could not be created.");
      }

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Document open error:", error);
      setDocumentError(error.message || "Document could not be opened.");
    }
  }

  async function handleDeleteDocument(filePath) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    setDocumentError("");
    setDocumentMessage("");

    try {
      const { error: deleteError } = await supabase.storage
        .from("student-documents")
        .remove([filePath]);

      if (deleteError) throw deleteError;

      setDocuments((current) =>
        current.filter((document) => document.path !== filePath)
      );
      setDocumentMessage("Document deleted successfully.");
    } catch (error) {
      console.error("Document delete error:", error);
      setDocumentError(error.message || "Document could not be deleted.");
    }
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!user) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const { error: saveError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name: fullName.trim(),
            phone: phone.trim() || null,
            city: city.trim() || null,
            preferred_course: preferredCourse.trim() || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (saveError) throw saveError;

      const { error: authUpdateError } = await supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      });

      if (authUpdateError) {
        console.error("Auth metadata update error:", authUpdateError);
        setMessage(
          "Profile saved, but the account display name could not be synced."
        );
      } else {
        setMessage("Profile updated successfully.");
      }
    } catch (saveError) {
      console.error("Profile save error:", saveError);
      setError(saveError.message || "Profile could not be saved.");
    } finally {
      setSaving(false);
    }
  }


  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          padding: "80px 24px",
          background: "#f6f8fc",
        }}
      >
        <div
          style={{
            maxWidth: "900px",
            margin: "0 auto",
            textAlign: "center",
            color: "#6b7280",
          }}
        >
          Loading profile...
        </div>
      </main>
    );
  }


  if (!user) {
    return (
      <main
        style={{
          minHeight: "100vh",
          padding: "80px 24px",
          background: "#f6f8fc",
        }}
      >
        <div
          style={{
            maxWidth: "900px",
            margin: "0 auto",
            background: "#fff",
            padding: "35px",
            borderRadius: "20px",
            border: "1px solid #e5e7eb",
          }}
        >
          <h1>Please log in</h1>

          <p>
            You need to log in before managing your profile.
          </p>
        </div>
      </main>
    );
  }


  return (
  <main
    className="profile-page"
    style={{
      minHeight: "100vh",
      padding: "60px 24px",
      background: "#f6f8fc",
    }}
  >
      <section
        style={{
          maxWidth: "900px",
          margin: "0 auto",
        }}
      >

        <div
          style={{
            marginBottom: "28px",
          }}
        >
          <span
            style={{
              color: "#78c043",
              fontSize: "11px",
              fontWeight: "800",
              letterSpacing: "1.5px",
            }}
          >
            MY PROFILE
          </span>

          <h1
            style={{
              color: "#111827",
              margin: "10px 0",
              fontSize: "36px",
            }}
          >
            Manage your profile
          </h1>

          <p
            style={{
              color: "#6b7280",
              margin: 0,
            }}
          >
            Keep your personal information and
            admission preferences up to date.
          </p>
        </div>


        <div
          style={{
            background: "#fff",
            padding: "24px",
            borderRadius: "18px",
            border: "1px solid #e5e7eb",
            marginBottom: "22px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
            <strong style={{ color: "#111827" }}>Profile Completion</strong>
            <strong style={{ color: "#65a832" }}>{profileCompletion}%</strong>
          </div>
          <div style={{ height: "10px", background: "#edf0f4", borderRadius: "20px", overflow: "hidden" }}>
            <div
              style={{
                width: `${profileCompletion}%`,
                height: "100%",
                background: "#78c043",
                borderRadius: "20px",
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <p style={{ color: "#6b7280", fontSize: "13px", margin: "12px 0 0" }}>
            Complete your name, phone, city and preferred course to finish your profile.
          </p>
        </div>

        <div
          style={{
            background: "#fff",
            padding: "32px",
            borderRadius: "20px",
            border: "1px solid #e5e7eb",
          }}
        >

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "15px",
              marginBottom: "30px",
              paddingBottom: "24px",
              borderBottom: "1px solid #e5e7eb",
            }}
          >

            <div
              style={{
                width: "58px",
                height: "58px",
                borderRadius: "50%",
                background: "#111827",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: "700",
              }}
            >
              {(fullName || user.email || "S")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <strong
                style={{
                  display: "block",
                  color: "#111827",
                  fontSize: "17px",
                }}
              >
                {fullName || "Student"}
              </strong>

              <span
                style={{
                  color: "#6b7280",
                  fontSize: "14px",
                }}
              >
                {user.email}
              </span>
            </div>

          </div>


          <form onSubmit={handleSave}>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(2, minmax(0, 1fr))",
                gap: "22px",
              }}
            >

              <label
                style={{
                  color: "#111827",
                  fontWeight: "600",
                }}
              >
                Full name

                <input
                  type="text"
                  value={fullName}
                  onChange={(event) =>
                    setFullName(event.target.value)
                  }
                  placeholder="Enter your full name"
                  required
                  style={{
                    display: "block",
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "8px",
                    padding: "13px 14px",
                    border:
                      "1px solid #dfe3ea",
                    borderRadius: "11px",
                    outline: "none",
                    color: "#111827",
                    background: "#fff",
                  }}
                />
              </label>


              <label
                style={{
                  color: "#111827",
                  fontWeight: "600",
                }}
              >
                Phone number

                <input
                  type="tel"
                  value={phone}
                  onChange={(event) =>
                    setPhone(event.target.value)
                  }
                  placeholder="Enter your phone number"
                  style={{
                    display: "block",
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "8px",
                    padding: "13px 14px",
                    border:
                      "1px solid #dfe3ea",
                    borderRadius: "11px",
                    outline: "none",
                    color: "#111827",
                    background: "#fff",
                  }}
                />
              </label>


              <label
                style={{
                  color: "#111827",
                  fontWeight: "600",
                }}
              >
                City

                <input
                  type="text"
                  value={city}
                  onChange={(event) =>
                    setCity(event.target.value)
                  }
                  placeholder="Enter your city"
                  style={{
                    display: "block",
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "8px",
                    padding: "13px 14px",
                    border:
                      "1px solid #dfe3ea",
                    borderRadius: "11px",
                    outline: "none",
                    color: "#111827",
                    background: "#fff",
                  }}
                />
              </label>


              <label
                style={{
                  color: "#111827",
                  fontWeight: "600",
                }}
              >
                Preferred course

                <input
                  type="text"
                  value={preferredCourse}
                  onChange={(event) =>
                    setPreferredCourse(
                      event.target.value
                    )
                  }
                  placeholder="Example: B.Tech, BCA, B.Com"
                  style={{
                    display: "block",
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "8px",
                    padding: "13px 14px",
                    border:
                      "1px solid #dfe3ea",
                    borderRadius: "11px",
                    outline: "none",
                    color: "#111827",
                    background: "#fff",
                  }}
                />
              </label>

            </div>


            {error && (
              <p
                style={{
                  marginTop: "20px",
                  color: "#dc2626",
                  background: "#fef2f2",
                  padding: "12px 14px",
                  borderRadius: "10px",
                }}
              >
                {error}
              </p>
            )}


            {message && (
              <p
                style={{
                  marginTop: "20px",
                  color: "#15803d",
                  background: "#f0fdf4",
                  padding: "12px 14px",
                  borderRadius: "10px",
                }}
              >
                {message}
              </p>
            )}


            <button
              type="submit"
              disabled={saving}
              style={{
                marginTop: "25px",
                padding: "13px 22px",
                background: "#111827",
                color: "#fff",
                border: "none",
                borderRadius: "10px",
                fontWeight: "700",
                cursor: saving
                  ? "not-allowed"
                  : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving
                ? "Saving..."
                : "Save Profile →"}
            </button>

          </form>

          <div
            style={{
              marginTop: "38px",
              paddingTop: "28px",
              borderTop: "1px solid #e5e7eb",
            }}
          >
            <h2 style={{ color: "#111827", fontSize: "22px", margin: "0 0 8px" }}>
              My Documents
            </h2>
            <p style={{ color: "#6b7280", fontSize: "14px", margin: "0 0 20px" }}>
              Securely store your marksheets, certificates and admission documents.
              PDF, JPG, PNG and WEBP files up to 5 MB are supported.
            </p>

            <label
              style={{
                display: "inline-block",
                padding: "12px 18px",
                background: "#111827",
                color: "#fff",
                borderRadius: "10px",
                fontWeight: "700",
                cursor: uploading ? "not-allowed" : "pointer",
                opacity: uploading ? 0.7 : 1,
              }}
            >
              {uploading ? "Uploading..." : "+ Upload Document"}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleDocumentUpload}
                disabled={uploading}
                style={{ display: "none" }}
              />
            </label>

            {documentError && (
              <p style={{ color: "#dc2626", background: "#fef2f2", padding: "11px 13px", borderRadius: "9px", marginTop: "16px" }}>
                {documentError}
              </p>
            )}

            {documentMessage && (
              <p style={{ color: "#15803d", background: "#f0fdf4", padding: "11px 13px", borderRadius: "9px", marginTop: "16px" }}>
                {documentMessage}
              </p>
            )}

            <div style={{ marginTop: "22px" }}>
              {documentsLoading ? (
                <p style={{ color: "#6b7280" }}>Loading documents...</p>
              ) : documents.length === 0 ? (
                <div style={{ padding: "22px", background: "#f9fafb", border: "1px dashed #d1d5db", borderRadius: "12px", textAlign: "center" }}>
                  <p style={{ color: "#6b7280", margin: 0 }}>No documents uploaded yet.</p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {documents.map((document) => (
                    <div
                      key={document.id}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        padding: "15px",
                        border: "1px solid #e5e7eb",
                        borderRadius: "12px",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: "1 1 180px" }}>
                        <strong style={{ display: "block", color: "#111827", overflowWrap: "anywhere" }}>
                          {document.name}
                        </strong>
                        <span style={{ color: "#6b7280", fontSize: "12px" }}>
                          {document.metadata?.size
                            ? `${(document.metadata.size / 1024).toFixed(1)} KB`
                            : "Uploaded document"}
                        </span>
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        <button type="button" onClick={() => handleViewDocument(document.path)} style={{ padding: "8px 12px", border: "1px solid #d1d5db", borderRadius: "8px", background: "#fff", cursor: "pointer" }}>
                          View
                        </button>
                        <button type="button" onClick={() => handleViewDocument(document.path, true)} style={{ padding: "8px 12px", border: "1px solid #d1d5db", borderRadius: "8px", background: "#fff", cursor: "pointer" }}>
                          Download
                        </button>
                        <button type="button" onClick={() => handleDeleteDocument(document.path)} style={{ padding: "8px 12px", border: "1px solid #fecaca", borderRadius: "8px", background: "#fff", color: "#dc2626", cursor: "pointer" }}>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>

      </section>
    </main>
  );
}

function App() {
  const { pathname } = useLocation();
  const [sessionUser, setSessionUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        authEventReceived = true;
        setSessionUser(session?.user || null);
        setAuthLoading(false);
      }
    });

    async function loadSession() {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        if (isMounted && !authEventReceived) {
          setSessionUser(session?.user || null);
        }
      } catch (error) {
        console.error("App session check error:", error);

        if (isMounted && !authEventReceived) {
          setSessionUser(null);
        }
      } finally {
        if (isMounted && !authEventReceived) {
          setAuthLoading(false);
        }
      }
    }

    loadSession();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const isAuthPage = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ].includes(pathname);

  const isAdminPage = pathname.startsWith("/admin");
  const showStudentLayout =
    Boolean(sessionUser) && !isAuthPage && !isAdminPage;

  const routes = (
      <Routes>

        <Route
          path="/"
          element={<Home />}
        />

        <Route
          path="/colleges"
          element={<Colleges />}
        />

        <Route
          path="/colleges/:id"
          element={<CollegeDetail />}
        />

        <Route
          path="/courses"
          element={<Courses />}
         />

        <Route
         path="/courses/:category/:course"
         element={<CourseDetail />}
         />

         <Route
         path="/courses/:category"
         element={<CourseDetail />}
         />

        <Route
          path="/exams"
          element={<Exams />}
        />

        <Route
          path="/exams/:category"
          element={<ExamDetail />}
        />

        <Route
          path="/exams/:category/:examId"
          element={<ExamInfo />}
        />

        <Route
          path="/scholarships"
          element={<Scholarships />}
        />

        <Route
          path="/compare"
          element={<Compare />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        <Route
          path="/signup"
          element={<Signup />}
        />

        <Route
          path="/admin-login"
          element={<AdminLogin />}
        />

        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminDashboard />
              </AdminLayout>
            </AdminRoute>
          }
        />

        <Route
          path="/admin/colleges"
          element={
            <AdminRoute>
              <AdminLayout>
                <CollegeManagement />
              </AdminLayout>
            </AdminRoute>
          }
        />

        <Route
          path="/admin/programs"
          element={
            <AdminRoute>
              <AdminLayout>
                <ProgramManagement />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/scholarships"
          element={
            <AdminRoute>
              <AdminLayout>
                <ScholarshipManagement />
              </AdminLayout>
            </AdminRoute>
          }
        />



        <Route
          path="/admin/students"
          element={
            <AdminRoute>
              <AdminLayout>
                <StudentManagement />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/applications"
          element={
             <AdminRoute>
               <AdminLayout>
                 <ApplicationsManagement />
               </AdminLayout>
              </AdminRoute>
         }
       />

        <Route
          path="/admin/important-dates"
          element={
            <AdminRoute>
              <AdminLayout>
                <ImportantDatesManagement />
              </AdminLayout>
            </AdminRoute>
          }
        />

        <Route
          path="/eligibility-checker"
          element={
            <ProtectedRoute>
              <EligibilityChecker />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai-admission-assistant"
          element={
            <ProtectedRoute>
              <AIAdmissionAssistant />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/saved-colleges"
          element={
            <ProtectedRoute>
              <SavedColleges />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-applications"
          element={
            <ProtectedRoute>
              <MyApplications />
            </ProtectedRoute>
          }
        />

        <Route
          path="/important-dates"
          element={
            <ProtectedRoute>
              <ImportantDates />
            </ProtectedRoute>
          }
        />

        <Route
          path="/scholarships/:id"
          element={<ScholarshipDetail />}
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
  );

  if (authLoading) {
    return (
      <div className="app">
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#6b7280",
            background: "#f6f8fc",
          }}
        >
          Checking your session...
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      {isAdminPage ? (
        routes
      ) : showStudentLayout ? (
        <StudentLayout>{routes}</StudentLayout>
      ) : (
        <>
          <Header />
          {routes}
          <Footer />
        </>
      )}
    </div>
  );
}

export default App;
