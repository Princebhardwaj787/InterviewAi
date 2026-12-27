import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Input } from "../components/ui/Input.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Badge } from "../components/ui/Badge.jsx";

const ROLES = [
  { id: "frontend", label: "Frontend", desc: "HTML, CSS, JavaScript & React" },
  { id: "backend", label: "Backend", desc: "Node.js, Express, DBs & APIs" },
  { id: "fullstack", label: "Fullstack", desc: "End-to-end MERN & system design" },
  { id: "dsa", label: "DSA", desc: "Data structures & algorithms" },
  { id: "hr", label: "HR", desc: "Behavioral & career questions" },
];

const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

const MODES = [
  {
    id: "standard",
    label: "Standard",
    desc: "Fixed difficulty. Questions come from the question bank at the difficulty you pick.",
  },
  {
    id: "adaptive",
    label: "Adaptive",
    desc: "Starts at your chosen difficulty. Difficulty adjusts after each answer based on your score.",
  },
  {
    id: "weak-topics",
    label: "Fix my weak topics",
    desc: "Focuses on topics where your past answers scored lowest.",
  },
];

const InterviewSetup = () => {
  const navigate = useNavigate();
  const [role, setRole] = useState("frontend");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [mode, setMode] = useState("standard");
  const [companies, setCompanies] = useState([]);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [companySlug, setCompanySlug] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadCompanies = async () => {
      try {
        const response = await api.get("/companies");
        if (active) {
          setCompanies(response.data?.data?.companies ?? []);
        }
      } catch {
        if (active) setCompanies([]);
      } finally {
        if (active) setCompaniesLoading(false);
      }
    };

    loadCompanies();

    return () => {
      active = false;
    };
  }, []);

  const selectedCompany =
    companies.find((company) => company.slug === companySlug) || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const payload = {
        role,
        difficulty,
        count: Number(count),
        mode,
        ...(selectedCompany ? { company: selectedCompany.slug } : {}),
      };
      const response = await api.post("/interviews", payload, {
        timeout: 45000,
      });
      const interviewId = response.data?.data?.interview?._id;
      if (!interviewId) {
        throw new Error("Interview ID missing in server response");
      }
      navigate(`/interviews/${interviewId}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not start the interview. Please make sure questions are seeded."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="page-container">
      <div className="mb-8">
        <h1 className="page-title">Start a Mock Interview</h1>
        <p className="page-subtitle">
          Choose your role, difficulty, company track, and mode. Each question
          has a 2-minute timer.
        </p>
      </div>

      <Alert type="error" message={error} onClose={() => setError("")} />

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-8 card p-6 sm:p-8"
      >
        <section>
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Select Role
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((item) => {
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <p className="text-sm font-semibold text-white">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Difficulty
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {DIFFICULTIES.map((item) => {
              const active = difficulty === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDifficulty(item.id)}
                  className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border-indigo-500 bg-indigo-600 text-white"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-200">
              Target Company
            </h2>
            <span className="text-xs text-slate-500">Optional</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Pick a company track to focus questions on its topics and see
            interview tips.
          </p>

          {companiesLoading ? (
            <p className="mt-3 text-xs text-slate-400">
              Loading company tracks...
            </p>
          ) : (
            <>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setCompanySlug("")}
                  className={`rounded-xl border p-4 text-left transition ${
                    companySlug === ""
                      ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <p className="text-sm font-semibold text-white">General</p>
                  <p className="mt-1 text-xs text-slate-400">
                    No specific company
                  </p>
                </button>

                {companies.map((company) => {
                  const active = companySlug === company.slug;
                  return (
                    <button
                      key={company.slug}
                      type="button"
                      onClick={() => setCompanySlug(company.slug)}
                      className={`rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40"
                          : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                      }`}
                    >
                      <p className="text-sm font-semibold text-white">
                        {company.name}
                      </p>
                      <p className="mt-1 text-xs capitalize text-slate-400">
                        {company.difficultyBias} difficulty bias
                      </p>
                    </button>
                  );
                })}
              </div>

              {!companiesLoading && companies.length === 0 && (
                <p className="mt-3 text-xs text-amber-400">
                  Company tracks are not available yet. Seed the companies on
                  the server to enable them.
                </p>
              )}

              {selectedCompany && (
                <Card className="mt-4 bg-slate-950/60 border-slate-700/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">
                      {selectedCompany.name} track
                    </p>
                    <Badge variant="primary" className="text-[10px] capitalize">
                      {selectedCompany.difficultyBias} bias
                    </Badge>
                  </div>

                  {selectedCompany.description && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {selectedCompany.description}
                    </p>
                  )}

                  {selectedCompany.focusTopics?.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Focus Topics
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {selectedCompany.focusTopics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-300"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedCompany.rounds?.length > 0 && (
                    <p className="mt-3 text-xs text-slate-400">
                      <span className="font-semibold uppercase tracking-wider text-slate-400">
                        Rounds:{" "}
                      </span>
                      {selectedCompany.rounds.join(" -> ")}
                    </p>
                  )}

                  {selectedCompany.tips?.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Tips
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {selectedCompany.tips.map((tip, index) => (
                          <li
                            key={index}
                            className="flex gap-2 text-xs leading-relaxed text-slate-300"
                          >
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </section>

        <section>
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Interview Mode
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {MODES.map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <p className="text-sm font-semibold text-white">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="question-count" className="text-sm font-semibold text-slate-200">
              Number of Questions
            </label>
            <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm font-semibold text-indigo-300">
              {count}
            </span>
          </div>
          <input
            id="question-count"
            type="range"
            min={3}
            max={10}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="mt-3 w-full cursor-pointer accent-indigo-500"
          />
          <div className="mt-1 flex justify-between text-xs text-slate-500">
            <span>3</span>
            <span>6</span>
            <span>10</span>
          </div>
        </section>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={submitting}
          className="w-full"
        >
          {submitting ? "Preparing Interview..." : "Start Interview"}
        </Button>
      </form>
    </main>
  );
};

export default InterviewSetup;
