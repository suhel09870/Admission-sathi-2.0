import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

function getCollegeName(college) {
  return college?.name || college?.college_name ||
    college?.institution_name || "Verified college";
}

function getCollegeLocation(college) {
  return [college?.city, college?.state].filter(Boolean).join(", ");
}

function AdmissionTools({ mode = "eligibility" }) {
  const isAI = mode === "ai";
  const [programs, setPrograms] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [qualification, setQualification] = useState("");
  const [stream, setStream] = useState("");
  const [course, setCourse] = useState("");
  const [resultSearch, setResultSearch] = useState("");
  const [criteriaFilter, setCriteriaFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("recent");
  const [marks, setMarks] = useState("");
  const [entranceExam, setEntranceExam] = useState("");
  const [question, setQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadData() {
      setLoading(true);
      setLoadError("");

      const [collegeResult, programResult] = await Promise.all([
        supabase.from("colleges").select("*")
          .eq("verification_status", "verified"),
        supabase.from("programs")
          .select("id,college_id,program_name,eligibility,academic_data_verified_at,source_url,admission_status")
          .not("academic_data_verified_at", "is", null)
          .not("source_url", "is", null)
          .neq("source_url", ""),
      ]);

      if (!active) return;

      if (collegeResult.error || programResult.error) {
        setLoadError(
          collegeResult.error?.message ||
          programResult.error?.message ||
          "Admission data could not be loaded."
        );
      } else {
        setColleges(collegeResult.data || []);
        setPrograms(programResult.data || []);
      }

      setLoading(false);
    }

    loadData();
    return () => { active = false; };
  }, []);

  const matches = useMemo(() => {
    const search = course.trim().toLowerCase();
    const collegeMap = new Map(colleges.map((item) => [String(item.id), item]));

    return programs
      .filter((program) => {
        if (!collegeMap.has(String(program.college_id))) return false;
        if (!search) return true;
        return (program.program_name || "").toLowerCase().includes(search);
      })
      .slice(0, 30)
      .map((program) => ({
        ...program,
        college: collegeMap.get(String(program.college_id)),
      }));
  }, [programs, colleges, course]);

  const filteredMatches = useMemo(() => {
    const query = resultSearch.trim().toLowerCase();

    return matches.filter((program) => {
      const name = getCollegeName(program.college).toLowerCase();
      const programName = (program.program_name || "").toLowerCase();
      const location = getCollegeLocation(program.college).toLowerCase();

      if (query && !name.includes(query) &&
          !programName.includes(query) && !location.includes(query)) return false;

      const hasCriteria = Boolean(program.eligibility?.trim());
      if (criteriaFilter === "published" && !hasCriteria) return false;
      if (criteriaFilter === "missing" && hasCriteria) return false;
      return true;
    }).sort((a, b) => {
      if (sortOrder === "college")
        return getCollegeName(a.college).localeCompare(getCollegeName(b.college));
      if (sortOrder === "program")
        return (a.program_name || "").localeCompare(b.program_name || "");
      return new Date(b.academic_data_verified_at || 0) -
        new Date(a.academic_data_verified_at || 0);
    });
  }, [matches, resultSearch, criteriaFilter, sortOrder]);

  const publishedCriteriaCount = matches.filter(
    (program) => Boolean(program.eligibility?.trim())
  ).length;


  async function askAssistant(event) {
    event.preventDefault();
    setAiLoading(true);
    setAiError("");
    setAiAnswer("");

    const { data, error } = await supabase.functions.invoke(
      "admission-assistant",
      {
        body: {
          question,
          qualification,
          stream,
          course,
          marks,
          entranceExam,
        },
      }
    );

    if (error) {
      setAiError(
        "AI service is not available yet. Please check that the admission-assistant Edge Function is deployed and its server-side API key is configured."
      );
    } else if (data?.answer) {
      setAiAnswer(data.answer);
    } else {
      setAiError(data?.error || "The assistant could not prepare an answer.");
    }

    setAiLoading(false);
  }

  return (
    <main className="admission-tools-page">
      <div className="admission-tools-heading">
        <span className="admission-tools-eyebrow">ADMISSION SAATHI 2.0</span>
        <h1>{isAI ? "AI Admission Assistant" : "Eligibility Checker"}</h1>
        <p>
          {isAI
            ? "Get admission guidance grounded in verified college and program information."
            : "Explore verified programs and review their published eligibility criteria."}
        </p>
      </div>

      <section className="admission-tools-panel">
        <h2>Your academic details</h2>
        <div className="admission-tools-form-grid">
          <label>
            Current qualification
            <input value={qualification} onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g. Class 12, Diploma, Graduation" />
          </label>
          <label>
            Stream / subject
            <input value={stream} onChange={(e) => setStream(e.target.value)}
              placeholder="e.g. Science, Commerce, Arts" />
          </label>
          <label>
            Course you're interested in
            <input value={course} onChange={(e) => setCourse(e.target.value)}
              placeholder="e.g. B.Tech, B.Com, MBA" />
          </label>
          <label>
            Marks / percentage (optional)
            <input value={marks} onChange={(e) => setMarks(e.target.value)}
              placeholder="Enter your marks if known" />
          </label>
          <label className="admission-tools-full">
            Entrance exam and score (optional)
            <input value={entranceExam} onChange={(e) => setEntranceExam(e.target.value)}
              placeholder="e.g. JEE Main, CUET, NEET" />
          </label>
        </div>
      </section>

      {isAI ? (
        <section className="admission-tools-panel">
          <h2>Ask your admission question</h2>
          <form onSubmit={askAssistant}>
            <label className="admission-tools-question">
              Your question
              <textarea required value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Which verified programs should I explore? What admission steps should I prepare for?"
                rows={4} />
            </label>
            <button className="admission-tools-primary" disabled={aiLoading}>
              {aiLoading ? "Preparing guidance..." : "Ask AI Assistant"}
            </button>
          </form>
          {aiError && <p className="admission-tools-error">{aiError}</p>}
          {aiAnswer && (
            <div className="admission-tools-answer">
              <h3>Assistant response</h3>
              <p>{aiAnswer}</p>
            </div>
          )}
          <p className="admission-tools-note">
            Guidance is informational. Always confirm admission rules and deadlines
            from the institution's official admission notice.
          </p>
        </section>
      ) : (
        <section className="admission-tools-panel">
          <div className="admission-tools-results-heading">
            <div>
              <h2>Verified program matches</h2>
              <p>Search verified programs and review their published admission criteria.</p>
            </div>
            <span>{filteredMatches.length} of {matches.length} programs</span>
          </div>

          <div className="eligibility-discovery-controls">
            <label>
              Search programs or colleges
              <input value={resultSearch}
                onChange={(event) => setResultSearch(event.target.value)}
                placeholder="Search college, course or city" />
            </label>
            <label>
              Eligibility information
              <select value={criteriaFilter}
                onChange={(event) => setCriteriaFilter(event.target.value)}>
                <option value="all">All verified programs</option>
                <option value="published">Criteria published</option>
                <option value="missing">Criteria not published</option>
              </select>
            </label>
            <label>
              Sort results
              <select value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}>
                <option value="recent">Recently verified</option>
                <option value="college">College A–Z</option>
                <option value="program">Program A–Z</option>
              </select>
            </label>
            <button type="button" className="eligibility-reset-button"
              onClick={() => {
                setResultSearch("");
                setCriteriaFilter("all");
                setSortOrder("recent");
                setCourse("");
              }}>
              Reset filters
            </button>
          </div>

          <div className="eligibility-criteria-summary">
            <span><strong>{matches.length}</strong> verified programs</span>
            <span><strong>{publishedCriteriaCount}</strong> with published criteria</span>
            <span><strong>{matches.length - publishedCriteriaCount}</strong> without published criteria</span>
          </div>

          {loading ? (
            <p>Loading verified admission data...</p>
          ) : loadError ? (
            <p className="admission-tools-error">{loadError}</p>
          ) : filteredMatches.length === 0 ? (
            <p>No programs match these filters. Try a broader search or reset filters.</p>
          ) : (
            <div className="admission-tools-results">
              {filteredMatches.map((program) => (
                <article className="admission-tools-result" key={program.id}>
                  <div>
                    <h3>{program.program_name || "Program name unavailable"}</h3>
                    <p className="admission-tools-college">
                      {getCollegeName(program.college)}
                      {getCollegeLocation(program.college)
                        ? ` · ${getCollegeLocation(program.college)}` : ""}
                    </p>
                  </div>
                  <span className={`admission-tools-status ${
                    program.eligibility?.trim()
                      ? "eligibility-criteria-published"
                      : "eligibility-criteria-missing"
                  }`}>
                    {program.eligibility?.trim()
                      ? "Criteria published · Verify official notice"
                      : "Criteria not published"}
                  </span>
                  <p>
                    <strong>Published eligibility:</strong>{" "}
                    {program.eligibility || "No eligibility details published in the verified record."}
                  </p>
                  <p className="eligibility-verified-date">
                    Verified record: {new Date(program.academic_data_verified_at).toLocaleDateString("en-IN")}
                  </p>
                  <a href={program.source_url} target="_blank" rel="noreferrer">
                    Check official source ↗
                  </a>
                </article>
              ))}
            </div>
          )}

          <p className="admission-tools-note">
            Your marks and entrance score are not treated as an eligibility decision.
            The available criteria are free-text, so confirm exact requirements,
            category rules and cut-offs in the official admission notice.
          </p>
        </section>
      )}
    </main>
  );
}

export function EligibilityChecker() {
  return <AdmissionTools mode="eligibility" />;
}

export function AIAdmissionAssistant() {
  return <AdmissionTools mode="ai" />;
}

export default AdmissionTools;
