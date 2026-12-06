"use client";

import { useRef, useState } from "react";
import { extractTextFromFile } from "@/lib/fileExtractor";
import {
  ROLE_GROUPS,
  replaceProfileFromCv,
  type RoleGroup,
} from "@/lib/cvParser";
import type { UserProfile } from "@/lib/types";

interface ProfileStepProps {
  profile: UserProfile;
  onChange: (profile: UserProfile) => void;
  onStartOver: () => void;
  onContinue: () => void;
}

const SAMPLE_CV_TEXT = `Aarav Sharma
Bengaluru, Karnataka | aarav.sharma.demo@example.com

EDUCATION
Indian Institute of Technology Madras (IIT Madras)
B.Tech in Computer Science and Engineering (2022 - 2026)

EXPERIENCE
Software Engineering Intern, Ather Energy (May 2025 - Jul 2025)
- Built real-time telemetry dashboards in React, TypeScript, and Next.js for battery diagnostics.

Backend Engineering Intern, Freshworks (May 2024 - Jul 2024)
- Developed internal developer tools and GraphQL microservices in Python and TypeScript.

SKILLS
TypeScript, React, Next.js, Node.js, Python, GraphQL, PostgreSQL, Docker, Tailwind CSS, LLMs

INTERESTS
AI Agents, Developer Tools, EVs, Sovereign AI, SaaS

TARGET ROLES
Founding Engineer Intern, Software Engineering Intern, Full-Stack Engineer Intern`;

interface ChipEditorProps {
  label: string;
  items: string[];
  placeholder: string;
  roleGroups?: RoleGroup[];
  onUpdate: (items: string[]) => void;
}

function ChipEditor({
  label,
  items,
  placeholder,
  roleGroups,
  onUpdate,
}: ChipEditorProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const addValue = (raw: string) => {
    const val = raw.trim();
    if (!val) return;
    if (!items.some((i) => i.toLowerCase() === val.toLowerCase())) {
      onUpdate([...items, val]);
    }
  };

  const addChip = () => {
    addValue(draft);
    setDraft("");
  };

  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </label>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300 ring-1 ring-indigo-500/30"
          >
            {item}
            <button
              type="button"
              onClick={() => onUpdate(items.filter((x) => x !== item))}
              aria-label={`Remove ${item}`}
              className="ml-0.5 rounded-full text-indigo-300 hover:text-white focus:outline-none"
            >
              ×
            </button>
          </span>
        ))}
        {items.length === 0 && (
          <span className="text-xs italic text-slate-500">None added yet</span>
        )}
      </div>
      {roleGroups && roleGroups.length > 0 && (
        <select
          value=""
          onChange={(e) => {
            const val = e.target.value;
            if (val === "__OTHER__") {
              inputRef.current?.focus();
            } else if (val) {
              addValue(val);
            }
          }}
          aria-label={`Select ${label}`}
          className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">Pick a role from list...</option>
          {roleGroups.map((group) => (
            <optgroup key={group.category} label={group.category}>
              {group.roles
                .filter(
                  (role) =>
                    !items.some((i) => i.toLowerCase() === role.toLowerCase())
                )
                .map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              {group.category === "Other" && (
                <option value="__OTHER__">Other (free text)</option>
              )}
            </optgroup>
          ))}
        </select>
      )}
      <div className="mt-2 flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addChip();
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        <button
          type="button"
          onClick={addChip}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Add
        </button>
      </div>
    </div>
  );
}

export function ProfileStep({
  profile,
  onChange,
  onStartOver,
  onContinue,
}: ProfileStepProps) {
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runExtraction = async (rawText: string) => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/extract-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawText }),
      });
      if (res.ok) {
        const data = await res.json();
        onChange(replaceProfileFromCv(rawText, data.profile));
        setStatusMsg(
          `Extracted profile facts (${data.provider === "rule-based" ? "offline rule-based" : data.provider}). Edit any chip below.`
        );
      } else {
        onChange(replaceProfileFromCv(rawText));
        setStatusMsg("Extracted profile facts locally (rule-based).");
      }
    } catch {
      onChange(replaceProfileFromCv(rawText));
      setStatusMsg("Extracted profile facts locally (rule-based).");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const text = await extractTextFromFile(file);
      await runExtraction(text);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not read uploaded file."
      );
      setLoading(false);
    } finally {
      input.value = "";
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-100">
            Upload CV or Load Sample
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Supports PDF, DOCX, or TXT. Text extraction runs in your browser at
            zero cost.
          </p>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/70 px-4 py-6 text-center transition hover:border-indigo-500/60 hover:bg-indigo-500/10">
            <span className="text-sm font-medium text-indigo-300">
              {loading ? "Extracting CV..." : "Choose a CV file (.pdf, .docx, .txt)"}
            </span>
            <span className="mt-1 text-xs text-slate-400">
              Your CV is processed in your browser and stays on this device.
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleFileUpload}
              disabled={loading}
              className="sr-only"
            />
          </label>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800 pt-4">
            <span className="text-xs text-slate-400">
              Want to test quickly?
            </span>
            <button
              type="button"
              onClick={() => runExtraction(SAMPLE_CV_TEXT)}
              disabled={loading}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              Load CV
            </button>
          </div>

          {statusMsg && (
            <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-100">Basic Details</h3>
          <div className="mt-3 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onChange({ ...profile, name: e.target.value })}
                placeholder="e.g. Aarav Sharma"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Your Email (for test-send)
              </label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => onChange({ ...profile, email: e.target.value })}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Current / Preferred City
              </label>
              <input
                type="text"
                value={profile.city}
                onChange={(e) => onChange({ ...profile, city: e.target.value })}
                placeholder="e.g. Bengaluru, Mumbai, Chennai"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Proof of Work (optional, 1 line)
              </label>
              <input
                type="text"
                value={profile.proof_of_work_text ?? ""}
                onChange={(e) =>
                  onChange({ ...profile, proof_of_work_text: e.target.value })
                }
                placeholder="e.g. an open-source SQLite query profiler"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Proof of Work Link (optional)
              </label>
              <input
                type="url"
                value={profile.proof_of_work_link ?? ""}
                onChange={(e) =>
                  onChange({ ...profile, proof_of_work_link: e.target.value })
                }
                placeholder="https://github.com/..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                Verified Background Chips
              </h2>
              <p className="text-xs text-slate-400">
                Only facts listed here will be used for matching and email
                personalisation.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setStatusMsg(null);
                  setErrorMsg(null);
                  onStartOver();
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Start over
              </button>
              <button
                type="button"
                onClick={onContinue}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                Find Matching Founders →
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <ChipEditor
              label="Education / Colleges"
              items={profile.education}
              placeholder="Add college (e.g. IIT Madras, BITS Pilani)"
              onUpdate={(education) => onChange({ ...profile, education })}
            />
            <ChipEditor
              label="Previous Companies / Labs"
              items={profile.previous_companies}
              placeholder="Add company (e.g. Ather Energy, Freshworks)"
              onUpdate={(previous_companies) =>
                onChange({ ...profile, previous_companies })
              }
            />
            <ChipEditor
              label="Technical Skills"
              items={profile.skills}
              placeholder="Add skill (e.g. TypeScript, Python, GraphQL)"
              onUpdate={(skills) => onChange({ ...profile, skills })}
            />
            <ChipEditor
              label="Interests / Sectors"
              items={profile.interests}
              placeholder="Add interest (e.g. AI Agents, EVs, SpaceTech)"
              onUpdate={(interests) => onChange({ ...profile, interests })}
            />
            <ChipEditor
              label="Target Roles"
              items={profile.target_roles}
              roleGroups={ROLE_GROUPS}
              placeholder="Or type a custom role..."
              onUpdate={(target_roles) => onChange({ ...profile, target_roles })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
