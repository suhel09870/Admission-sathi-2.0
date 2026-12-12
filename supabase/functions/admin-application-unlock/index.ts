import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return respond({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } =
      await authClient.auth.getUser();

    if (authError || !user) return respond({ error: "Invalid session" }, 401);

    const adminClient = createClient(supabaseUrl, serviceKey);

    const { data: role } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (role?.role !== "admin") {
      return respond({ error: "Admin access required" }, 403);
    }

    const body = await req.json();
    const { requestId, decision, durationHours, adminNote } = body;

    if (adminNote !== undefined && adminNote !== null && typeof adminNote !== "string") {
      return respond({ error: "Admin note must be text" }, 400);
    }

    const normalizedAdminNote =
      typeof adminNote === "string" ? adminNote.trim() : "";

    if (normalizedAdminNote.length > 1000) {
      return respond({ error: "Admin note cannot exceed 1000 characters" }, 400);
    }

    const escapedAdminNote = normalizedAdminNote.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character] ?? character);

    if (!requestId || !["approve", "reject"].includes(decision)) {
      return respond({ error: "Invalid request details" }, 400);
    }

    const hours = Number(durationHours);

    if (
      decision === "approve" &&
      (!Number.isFinite(hours) || hours <= 0 || hours > 720)
    ) {
      return respond({ error: "Unlock duration must be between 1 and 720 hours" }, 400);
    }

    const { data: unlockRequest, error: requestError } = await adminClient
      .from("application_unlock_requests")
      .select("id, application_id, user_id, status")
      .eq("id", requestId)
      .single();

    if (requestError || !unlockRequest) {
      return respond({ error: "Unlock request not found" }, 404);
    }

    if (unlockRequest.status !== "pending") {
      return respond({ error: "This request has already been reviewed" }, 409);
    }

    let approvedUntil: string | null = null;
    let application: { id: number; is_locked: boolean; colleges?: { name?: string } | null } | null = null;

    if (decision === "approve") {
      const { data, error: appError } = await adminClient
        .from("applications")
        .select("id, is_locked, colleges(name)")
        .eq("id", unlockRequest.application_id)
        .eq("user_id", unlockRequest.user_id)
        .single();

      if (appError || !data || !data.is_locked) {
        return respond({ error: "Application is not locked or was not found" }, 409);
      }

      application = data as typeof application;
      approvedUntil = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    }

    // Claim the pending request first to prevent duplicate approvals.
    const { data: reviewedRequest, error: reviewError } = await adminClient
      .from("application_unlock_requests")
      .update({
        status: decision === "approve" ? "approved" : "rejected",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        approved_until: approvedUntil,
        admin_note: normalizedAdminNote || null,
      })
      .eq("id", requestId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (reviewError) return respond({ error: reviewError.message }, 500);
    if (!reviewedRequest) {
      return respond({ error: "This request has already been reviewed" }, 409);
    }

    let notificationSent = false;
    let notificationError: string | null = null;

    if (decision === "approve" && application && approvedUntil) {
      const { data: updatedApplication, error: appUpdateError } = await adminClient
        .from("applications")
        .update({ unlock_expires_at: approvedUntil })
        .eq("id", application.id)
        .eq("is_locked", true)
        .select("id")
        .maybeSingle();

      if (appUpdateError || !updatedApplication) {
        await adminClient
          .from("application_unlock_requests")
          .update({
            status: "pending",
            reviewed_by: null,
            reviewed_at: null,
            approved_until: null,
            admin_note: null,
          })
          .eq("id", requestId)
          .eq("status", "approved");

        return respond({
          error: appUpdateError?.message || "Application lock status changed before approval. Please reload and retry.",
        }, 409);
      }

      const collegeRelation = application.colleges;
      const collegeName = Array.isArray(collegeRelation)
        ? collegeRelation[0]?.name ?? "your college application"
        : collegeRelation?.name ?? "your college application";

      const { error: approvalNotificationError } = await adminClient
        .from("notifications")
        .insert({
          user_id: unlockRequest.user_id,
          application_id: application.id,
          title: "Application Temporarily Unlocked",
          message: `Your ${collegeName} application is unlocked until ${new Date(approvedUntil).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}.${normalizedAdminNote ? ` Admin note: ${normalizedAdminNote}` : ""}`,
        });

      notificationSent = !approvalNotificationError;
      notificationError = approvalNotificationError?.message ?? null;
    }

    if (decision === "reject") {
      const { data: rejectedApplication } = await adminClient
        .from("applications")
        .select("colleges(name)")
        .eq("id", unlockRequest.application_id)
        .eq("user_id", unlockRequest.user_id)
        .maybeSingle();

      const collegeRelation = rejectedApplication?.colleges;
      const collegeName = Array.isArray(collegeRelation)
        ? collegeRelation[0]?.name ?? "your application"
        : collegeRelation?.name ?? "your application";

      const noteText = normalizedAdminNote
        ? ` Admin note: ${normalizedAdminNote}`
        : "";

      const { error: rejectionNotificationError } = await adminClient
        .from("notifications")
        .insert({
          user_id: unlockRequest.user_id,
          application_id: unlockRequest.application_id,
          title: "Application Unlock Request Rejected",
          message: `Your request to unlock ${collegeName} was rejected.${noteText}`,
        });

      notificationSent = !rejectionNotificationError;
      notificationError = rejectionNotificationError?.message ?? null;
    }

    let emailSent = false;
    let emailError: string | null = null;

    if (decision === "approve") {
      try {
        const resendKey = Deno.env.get("RESEND_API_KEY");
        const emailFrom = Deno.env.get("EMAIL_FROM");

        if (!resendKey || !emailFrom) {
          emailError = "Email setup pending: Resend credentials are not configured.";
        } else {
          const { data: student, error: studentError } =
            await adminClient.auth.admin.getUserById(unlockRequest.user_id);

          if (studentError || !student.user?.email) {
            emailError = "Student email could not be retrieved.";
          } else {
            const expiry = new Date(approvedUntil!).toLocaleString("en-IN", {
              dateStyle: "long",
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            });

            const emailResponse = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: emailFrom,
                to: [student.user.email],
                subject: "Your Admission Saathi application is temporarily unlocked",
                html: `<p>Your application unlock request has been approved.</p>
                  <p>You can edit or delete your application until <strong>${expiry} IST</strong>.</p>
                  <p>After this time, the application will automatically become locked again.</p>
                  ${escapedAdminNote ? `<p><strong>Admin note:</strong> ${escapedAdminNote}</p>` : ""}
                  <p>Admission Saathi Team</p>`,
              }),
            });

            emailSent = emailResponse.ok;
            if (!emailSent) {
              const responseText = await emailResponse.text();

              try {
                const responseData = JSON.parse(responseText);
                emailError = String(
                  responseData.message || responseData.error || responseText
                ).slice(0, 400);
              } catch {
                emailError = responseText.slice(0, 400) ||
                  `Email provider returned HTTP ${emailResponse.status}.`;
              }
            }
          }
        }
      } catch (error) {
        emailError = error instanceof Error
          ? error.message
          : "Email delivery failed unexpectedly.";
      }
    }

    return respond({
      success: true,
      decision,
      approvedUntil,
      emailSent,
      emailError,
      notificationSent,
      notificationError,
    });
  } catch (error) {
    return respond({
      error: error instanceof Error ? error.message : "Unexpected server error",
    }, 500);
  }
});
