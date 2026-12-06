"use client";

import { useMemo, useState } from "react";
import type { MatchResult } from "@/lib/types";

interface PeopleStepProps {
  matches: MatchResult[];
  onInspect: (match: MatchResult) => void;
  onDraftEmail: (match: MatchResult) => void;
}

export function PeopleStep({
  matches,
  onInspect,
  onDraftEmail,
}: PeopleStepProps) {
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("All");

  const cities = useMemo(() => {
    const set = new Set(matches.map((m) => m.startup.city));
    return ["All", ...Array.from(set)];
  }, [matches]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (cityFilter !== "All" && m.startup.city !== cityFilter) return false;
      if (!q) return true;
      return (
        m.founder.name.toLowerCase().includes(q) ||
        m.startup.company.toLowerCase().includes(q) ||
        m.startup.sector.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q)
      );
    });
  }, [matches, query, cityFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Ranked Founders ({filtered.length})
          </h2>
          <p className="text-xs text-slate-400">
            Ranked by weighted overlap (college, past company, skills,
            interests, city, role fit). Reasons use only verified facts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search founder, company, sector..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Filter by city"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            {cities.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All Cities" : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center text-sm text-slate-400">
          No founders match your current filter. Try clearing the search box.
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm transition hover:border-indigo-500/40 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-100">
                    {m.founder.name}
                  </h3>
                  <span className="text-xs text-slate-400">
                    {m.founder.role ?? "Founder"} @{" "}
                    <strong className="font-medium text-slate-200">
                      {m.startup.company}
                    </strong>
                  </span>
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    {m.startup.city} · {m.startup.stage}
                  </span>
                  <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
                    Score: {m.score.total}
                  </span>
                </div>

                <p className="text-sm text-slate-300">{m.reason}</p>

                <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-400">
                  {m.shared_facts.colleges.length === 0 &&
                    m.shared_facts.companies.length === 0 &&
                    m.shared_facts.skills_sectors.length === 0 && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-300">
                        Weak match: no shared background
                      </span>
                    )}
                  {m.score.shared_college > 0 && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                      +College ({m.score.shared_college})
                    </span>
                  )}
                  {m.score.shared_company > 0 && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                      +Company ({m.score.shared_company})
                    </span>
                  )}
                  {m.score.skill_sector_overlap > 0 && (
                    <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-blue-300">
                      +Skills ({m.score.skill_sector_overlap})
                    </span>
                  )}
                  {m.score.interest_overlap > 0 && (
                    <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-blue-300">
                      +Interests ({m.score.interest_overlap})
                    </span>
                  )}
                  {m.score.city_match > 0 && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                      +City ({m.score.city_match})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onInspect(m)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Profile & Email
                </button>
                <button
                  type="button"
                  onClick={() => onDraftEmail(m)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Draft Cold Email →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
