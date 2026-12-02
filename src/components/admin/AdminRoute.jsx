import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

export default function AdminRoute({ children }) {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        if (active) setStatus("unauthenticated");
        return;
      }

      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (active) {
        setStatus(!error && data?.role === "admin" ? "allowed" : "denied");
      }
    }

    checkAdmin().catch((error) => {
      console.error("Admin access check error:", error);
      if (active) setStatus("denied");
    });

    return () => {
      active = false;
    };
  }, []);

  if (status === "checking") {
    return <main className="admin-loading">Checking admin access...</main>;
  }

  if (status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  if (status !== "allowed") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
