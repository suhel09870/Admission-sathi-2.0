import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return response({ error: "Method not allowed." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  const authorization = request.headers.get("Authorization");

  if (!supabaseUrl || !anonKey || !authorization) {
    return response({ error: "Authentication or server configuration is missing." }, 401);
  }
  if (!openAiKey) {
    return response({ error: "AI provider key is not configured on the server." }, 503);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

  const { data: userData, error: authError } = await supabase.auth.getUser();
  if (authError || !userData.user) {
    return response({ error: "Please sign in to use the admission assistant." }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return response({ error: "Invalid request body." }, 400);
  }

  const question = String(body.question || "").trim().slice(0, 1500);
  if (!question) return response({ error: "Please enter a question." }, 400);

  const [collegeResult, programResult] = await Promise.all([
    supabase.from("colleges").select("*")
      .eq("verification_status", "verified").limit(100),
    supabase.from("programs")
      .select("id,college_id,program_name,eligibility,academic_data_verified_at,source_url,admission_status")
      .not("academic_data_verified_at", "is", null)
      .not("source_url", "is", null)
      .neq("source_url", "")
      .limit(250),
  ]);

  if (collegeResult.error || programResult.error) {
    return response({ error: "Could not retrieve verified admission records." }, 500);
  }

  const colleges = collegeResult.data || [];
  const collegeMap = new Map(colleges.map((college) => [
    String(college.id),
    {
      name: college.name || college.college_name || college.institution_name || "College",
      city: college.city || null,
      state: college.state || null,
    },
  ]));

  const verifiedPrograms = (programResult.data || [])
    .filter((program) => collegeMap.has(String(program.college_id)))
    .map((program) => ({
      college: collegeMap.get(String(program.college_id)),
      program: program.program_name,
      eligibility: program.eligibility || null,
      admission_status: program.admission_status || null,
      source_url: program.source_url,
    }));

  const studentContext = {
    qualification: body.qualification || null,
    stream: body.stream || null,
    course_interest: body.course || null,
    marks: body.marks || null,
    entrance_exam: body.entranceExam || null,
  };

  const systemPrompt = `
You are Admission Saathi's educational admission information assistant.
Answer using ONLY the verified college and program records supplied below.
Do not invent colleges, courses, fees, cut-offs, eligibility, dates, rankings,
scholarships, entrance requirements, or admission outcomes.
If the supplied records do not answer something, say the information is not
available in the verified records and direct the student to the official source.
Program eligibility is free-text and may be incomplete: never declare a student
eligible or ineligible based only on marks or an ambiguous description.
Clearly distinguish verified record facts from general preparation guidance.
Use concise, supportive language. Do not request passwords or sensitive documents.
Include relevant source URLs from the supplied records when useful.
`;

  const userPrompt = JSON.stringify({
    student: studentContext,
    question,
    verified_records: verifiedPrograms,
  });

  try {
    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!aiResponse.ok) {
      return response({ error: "The AI provider could not complete the request." }, 502);
    }

    const result = await aiResponse.json();
    const answer = result.choices?.[0]?.message?.content;
    if (!answer) return response({ error: "No answer was returned." }, 502);

    return response({ answer });
  } catch {
    return response({ error: "The admission assistant is temporarily unavailable." }, 502);
  }
});
