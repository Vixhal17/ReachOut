"use client";

import { useEffect, useState } from "react";
import type { EmailCandidate, MatchResult } from "@/lib/types";

interface ProfileDrawerProps {
  match: MatchResult | null;
  onClose: () => void;
  onDraftEmail: (match: MatchResult) => void;
}

const STATUS_BADGE: Record<string, string> = {
  valid: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  risky: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  "catch-all": "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  invalid: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  unverified: "bg-slate-800 text-slate-300 ring-slate-700",
  "unverified (MX ok)": "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  "unverified (DNS error)": "bg-amber-500/15 text-amber-300 ring-amber-500/30",
};

export function ProfileDrawer({
  match,
  onClose,
  onDraftEmail,
}: ProfileDrawerProps) {
  const [candidates, setCandidates] = useState<EmailCandidate[] | null>(null);
  const [mxHosts, setMxHosts] = useState<string[]>([]);
  const [isCatchAll, setIsCatchAll] = useState(false);
  const [smtpStatus, setSmtpStatus] = useState<
    "available" | "unavailable" | null
  >(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCandidates(null);
    setMxHosts([]);
    setIsCatchAll(false);
    setSmtpStatus(null);
    setError(null);
  }, [match?.id]);

  if (!match) return null;

  const { founder, startup } = match;

  const runEmailFinder = async (enableSmtpProbe: boolean) => {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          founderName: founder.name,
          domain: startup.domain,
          enableSmtpProbe,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      setCandidates(data.candidates ?? []);
      setMxHosts(data.mxHosts ?? []);
      setIsCatchAll(Boolean(data.isCatchAll));
      setSmtpStatus(data.smtp ?? "unavailable");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify email");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${founder.name} profile`}
    >
      <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-100">{founder.name}</h2>
            <p className="text-sm text-slate-400">
              {founder.role ?? "Founder"} · {startup.company}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile drawer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          {/* Founder background */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Founder Background
            </h3>
            <dl className="mt-2 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Education</dt>
                <dd className="font-medium text-slate-100">
                  {founder.college ?? (
                    <span className="italic text-slate-500">Unverified (null)</span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Prior Companies</dt>
                <dd className="text-right font-medium text-slate-100">
                  {founder.previous_companies.length > 0
                    ? founder.previous_companies.join(", ")
                    : "None listed"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Company details */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Company — {startup.company}
            </h3>
            <div className="mt-2 space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-medium text-indigo-300">
                  {startup.sector}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  {startup.stage}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  {startup.city}
                </span>
              </div>
              <p className="text-slate-200">{startup.one_line}</p>
              <p className="text-xs text-slate-400">
                <strong className="text-slate-200">Why interesting:</strong>{" "}
                {startup.why_interesting}
              </p>
            </div>
          </section>

          {/* Email finding module */}
          <section>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Email-Finding Module ({startup.domain})
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => runEmailFinder(false)}
                  disabled={checking}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                >
                  {checking ? "Checking..." : "Find & Check MX"}
                </button>
                <button
                  type="button"
                  onClick={() => runEmailFinder(true)}
                  disabled={checking}
                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  + SMTP Probe
                </button>
              </div>
            </div>

            {error && (
              <p className="mt-2 rounded bg-rose-500/15 p-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            {candidates && (
              <div className="mt-2 space-y-2">
                <div className="text-xs text-slate-400">
                  MX: {mxHosts.length > 0 ? mxHosts[0] : "None found"}
                  {isCatchAll && " · Catch-all domain detected (uncertain)"}
                </div>
                {mxHosts.length > 0 && smtpStatus === "unavailable" && (
                  <div className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300">
                    MX check passed. SMTP check unavailable on this host.
                  </div>
                )}
                {candidates.map((c) => (
                  <div
                    key={c.address}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-medium text-slate-100">
                        {c.address}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Source: {c.source} · Confidence: {c.confidence}
                        {c.reason ? ` · ${c.reason}` : ""}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                        STATUS_BADGE[c.status] ?? STATUS_BADGE.unverified
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Sources */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Verified Sources
            </h3>
            <ul className="mt-1.5 space-y-1 text-xs">
              {Array.from(
                new Set([founder.source_url, ...startup.sources])
              ).map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-400 underline hover:text-indigo-300"
                  >
                    {url}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="mt-auto border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => onDraftEmail(match)}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Draft Grounded Email →
          </button>
        </div>
      </div>
    </div>
  );
}
