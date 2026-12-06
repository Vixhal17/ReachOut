"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildAllowedFactsList,
  checkFlaggedPhrases,
  checkNoInventedFacts,
  countWords,
  generateEmail,
  lintEmailFormatting,
  type FactClaim,
  type ToneVariant,
} from "@/lib/emailGenerator";
import type { MatchResult, OutreachRecord, UserProfile } from "@/lib/types";

interface EmailStepProps {
  match: MatchResult | null;
  profile: UserProfile;
  onSaveOutreach: (record: OutreachRecord) => void;
  onGoToPeople: () => void;
  onGoToProfile: () => void;
}

const TONES: { id: ToneVariant; label: string }[] = [
  { id: "direct", label: "Direct" },
  { id: "warm", label: "Warm" },
  { id: "builder", label: "Builder" },
];

export function EmailStep({
  match,
  profile,
  onSaveOutreach,
  onGoToPeople,
  onGoToProfile,
}: EmailStepProps) {
  const [tone, setTone] = useState<ToneVariant>("direct");
  const [selectedRole, setSelectedRole] = useState(
    profile.target_roles[0] ?? ""
  );
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [testEmail, setTestEmail] = useState(profile.email || "");
  const [factsUsed, setFactsUsed] = useState<FactClaim[]>([]);
  const [sending, setSending] = useState(false);
  const [rephrasing, setRephrasing] = useState(false);
  const [groqEnabled, setGroqEnabled] = useState(false);
  const [sendResult, setSendResult] = useState<{
    message: string;
    mailtoUrl?: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.groqEnabled === "boolean") {
          setGroqEnabled(data.groqEnabled);
        }
      })
      .catch(() => {
        setGroqEnabled(false);
      });
  }, []);

  useEffect(() => {
    setSelectedRole((prev) =>
      prev && profile.target_roles.includes(prev)
        ? prev
        : profile.target_roles[0] ?? ""
    );
  }, [profile.target_roles]);

  const regenerate = (selectedTone: ToneVariant, roleOverride?: string) => {
    if (!match) return;
    const role = (roleOverride ?? selectedRole).trim();
    if (!role) return;
    const generated = generateEmail(match, profile, selectedTone, role);
    setSubject(generated.subject);
    setBody(generated.body);
    setFactsUsed(generated.factsUsed);
    setSendResult(null);
  };

  useEffect(() => {
    if (match && selectedRole) {
      regenerate(tone, selectedRole);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.id, selectedRole]);

  const allowedFacts = useMemo(() => {
    if (!match) return [];
    return buildAllowedFactsList(match, profile);
  }, [match, profile]);

  const flaggedEntities = useMemo(() => {
    if (!match) return [];
    return checkNoInventedFacts(`${subject}\n${body}`, allowedFacts);
  }, [match, subject, body, allowedFacts]);

  const flaggedPhrases = useMemo(() => {
    if (!match) return [];
    return checkFlaggedPhrases(`${subject}\n${body}`, allowedFacts);
  }, [match, subject, body, allowedFacts]);

  const lintWarnings = useMemo(() => {
    return lintEmailFormatting(`${subject}\n${body}`);
  }, [subject, body]);

  const isWeakMatch = useMemo(() => {
    if (!match) return false;
    return (
      match.shared_facts.colleges.length === 0 &&
      match.shared_facts.companies.length === 0 &&
      match.shared_facts.skills_sectors.length === 0
    );
  }, [match]);

  const wordCount = useMemo(() => countWords(body), [body]);

  if (!match) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
        <p className="text-sm text-slate-400">
          Select a founder from the <strong className="text-slate-200">People</strong> step to draft a
          grounded cold email.
        </p>
        <button
          type="button"
          onClick={onGoToPeople}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Browse Ranked Founders
        </button>
      </div>
    );
  }

  if (!selectedRole.trim()) {
    return (
      <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 p-10 text-center">
        <h2 className="text-base font-semibold text-slate-100">
          Pick a target role first
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Add at least one target role in your profile so your email subject and
          ask reflect the role you actually want.
        </p>
        <button
          type="button"
          onClick={onGoToProfile}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Pick a role in Profile →
        </button>
      </div>
    );
  }

  const handleToneChange = (newTone: ToneVariant) => {
    setTone(newTone);
    regenerate(newTone);
  };

  const handleGroqRephrase = async () => {
    setRephrasing(true);
    setSendResult(null);
    try {
      const res = await fetch("/api/rephrase-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          body,
          tone,
          allowedFacts,
          selectedRole,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubject(data.subject);
        setBody(data.body);
        setSendResult({
          message:
            data.provider === "template-only"
              ? "GROQ_API_KEY not set — using deterministic template."
              : data.provider === "template-fallback-role-guard"
                ? `Groq output rejected: it changed or introduced a job title (${data.rejectedRoles?.join(", ") || "missing locked role"}). Kept grounded template.`
                : data.provider === "template-fallback-hallucination-guard"
                  ? `Groq output rejected by hallucination guard (flagged: ${data.rejectedFlaggedEntities?.join(", ")}). Kept grounded template.`
                  : `Rephrased via ${data.provider} (passed fact & role check).`,
        });
      }
    } finally {
      setRephrasing(false);
    }
  };

  const handleTestSend = async () => {
    setSending(true);
    setSendResult(null);
    try {
      const res = await fetch("/api/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          body,
          userEmail: testEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSendResult({ message: data.error || "Test send failed." });
        return;
      }
      setSendResult({
        message: data.message,
        mailtoUrl: data.mailtoUrl,
      });
      onSaveOutreach({
        id: match.id,
        founder_name: match.founder.name,
        company: match.startup.company,
        status: "Test-sent",
        subject,
        body,
        notes: `Test-sent (${data.mode})`,
        updated_at: new Date().toISOString().slice(0, 10),
      });
    } finally {
      setSending(false);
    }
  };

  const handleSaveDraft = () => {
    onSaveOutreach({
      id: match.id,
      founder_name: match.founder.name,
      company: match.startup.company,
      status: "Draft",
      subject,
      body,
      notes: "",
      updated_at: new Date().toISOString().slice(0, 10),
    });
    setSendResult({ message: "Saved draft to Outreach Tracker." });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Editor */}
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                Email to {match.founder.name}
              </h2>
              <p className="text-xs text-slate-400">
                {match.founder.role ?? "Founder"} @ {match.startup.company} · Role:{" "}
                <strong className="text-slate-200">{selectedRole}</strong>
              </p>
              {profile.target_roles.length > 1 && (
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  aria-label="Select target role"
                  className="mt-1.5 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                >
                  {profile.target_roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleToneChange(t.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    tone === t.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-300">
                  Body
                </label>
                <span
                  className={`text-xs font-medium ${
                    wordCount > 120 ? "text-amber-400" : "text-emerald-400"
                  }`}
                >
                  {wordCount} / 120 words
                </span>
              </div>
              <textarea
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {isWeakMatch && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                <strong>Weak match: no shared background</strong> (no shared
                college, company, or skill overlap with {match.founder.name}).
              </div>
            )}

            {flaggedEntities.length > 0 ? (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                <strong>Unverified entity check:</strong> The following entities
                were not found in your profile or {match.startup.company}&apos;s
                DB record:{" "}
                <span className="font-mono font-semibold">
                  {flaggedEntities.join(", ")}
                </span>
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                <strong>Fact check passed:</strong> All named entities match
                verified profile or DB facts.
              </div>
            )}

            {flaggedPhrases.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                <strong>Flagged phrases:</strong> Avoid ungrounded flattery
                unless backed by a fact:{" "}
                <span className="font-mono font-semibold">
                  {flaggedPhrases.join(", ")}
                </span>
              </div>
            )}

            {lintWarnings.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                <strong>Formatting lint:</strong> {lintWarnings.join(" · ")}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Your test email (mailto: To field is always this address)
              </label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => regenerate(tone)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Regenerate
                </button>
                <button
                  type="button"
                  onClick={handleGroqRephrase}
                  disabled={rephrasing || !groqEnabled}
                  title={
                    groqEnabled
                      ? "Rephrase with Groq"
                      : "Groq optional — set GROQ_API_KEY in .env to enable"
                  }
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {rephrasing
                    ? "Rephrasing..."
                    : groqEnabled
                      ? "Rephrase (Groq)"
                      : "Rephrase (Groq: not configured)"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Save Draft
                </button>
              </div>

              <button
                type="button"
                onClick={handleTestSend}
                disabled={sending}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {sending ? "Sending..." : "Test send to myself"}
              </button>
            </div>

            {sendResult && (
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200">
                <p>{sendResult.message}</p>
                {sendResult.mailtoUrl && (
                  <a
                    href={sendResult.mailtoUrl}
                    className="mt-1.5 inline-block font-semibold text-indigo-400 underline"
                  >
                    Open in your mail client (mailto:) →
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Facts Used Panel */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-100">
            Facts Used (Provenance)
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Every claim in the generated email traces back to your profile or a
            verified DB source.
          </p>

          <ul className="mt-4 space-y-2.5">
            {factsUsed.map((f, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">{f.claim}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      f.source === "shared"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : f.source === "startup_db"
                          ? "bg-indigo-500/20 text-indigo-300"
                          : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {f.source.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1 break-all text-[11px] text-slate-400">
                  {f.detail}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/15 p-3 text-[11px] text-amber-200">
            <strong>Safety Rule:</strong> Emails are never sent to real
            founders. &ldquo;Test send to myself&rdquo; routes only to your own
            configured test inbox or opens a local{" "}
            <code>mailto:</code> draft.
          </div>
        </div>
      </div>
    </div>
  );
}
