import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

export default function AdminRoute({ children }) {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function checkAdmin() {
      const currentRequest = ++requestId;

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          if (active && currentRequest === requestId) {
            setStatus("unauthenticated");
          }
          return;
        }

        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (active && currentRequest === requestId) {
          setStatus(!error && data?.role === "admin" ? "allowed" : "denied");
        }
      } catch (error) {
        console.error("Admin access check error:", error);

        if (active && currentRequest === requestId) {
          setStatus("denied");
        }
      }
    }

    checkAdmin();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      if (!active) return;

      setStatus("checking");

      // Keep Supabase queries outside the auth state callback.
      queueMicrotask(() => {
        if (active) checkAdmin();
      });
    });

    return () => {
      active = false;
      requestId += 1;
      subscription.unsubscribe();
    };
  }, []);

  if (status === "checking") {
    return <main className="admin-loading">Checking admin access...</main>;
  }

  if (status === "unauthenticated") {
    return <Navigate to="/admin-login" replace />;
  }

  if (status !== "allowed") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
