"use client";

import { useState } from "react";
import type { OutreachRecord, OutreachStatus } from "@/lib/types";

interface TrackerStepProps {
  records: OutreachRecord[];
  onUpdateRecord: (updated: OutreachRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearTracker: () => void;
}

const STATUSES: OutreachStatus[] = [
  "Draft",
  "Test-sent",
  "Contacted",
  "Replied",
  "Follow-up due",
  "Closed",
];

const STATUS_STYLE: Record<OutreachStatus, string> = {
  Draft: "bg-slate-800 text-slate-300",
  "Test-sent": "bg-indigo-500/20 text-indigo-300",
  Contacted: "bg-blue-500/20 text-blue-300",
  Replied: "bg-emerald-500/20 text-emerald-300",
  "Follow-up due": "bg-amber-500/20 text-amber-300",
  Closed: "bg-rose-500/20 text-rose-300",
};

export function TrackerStep({
  records,
  onUpdateRecord,
  onDeleteRecord,
  onClearTracker,
}: TrackerStepProps) {
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const filtered =
    statusFilter === "All"
      ? records
      : records.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            Outreach Tracker ({filtered.length})
          </h2>
          <p className="text-xs text-slate-400">
            Persisted locally in your browser (localStorage). Track drafts,
            test-sends, follow-up dates, and notes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter outreach by status"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {records.length > 0 && (
            <button
              type="button"
              onClick={onClearTracker}
              className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
            >
              Clear tracker
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900 p-10 text-center text-sm text-slate-400">
          No outreach records yet. Save a draft or run a test-send in the{" "}
          <strong className="text-slate-200">Emails</strong> tab to start tracking.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Founder / Company</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Follow-up Date</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-100">
                      {rec.founder_name}
                    </div>
                    <div className="text-xs text-slate-400">{rec.company}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={rec.status}
                      onChange={(e) =>
                        onUpdateRecord({
                          ...rec,
                          status: e.target.value as OutreachStatus,
                          updated_at: new Date().toISOString().slice(0, 10),
                        })
                      }
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold focus:outline-none ${
                        STATUS_STYLE[rec.status]
                      }`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-slate-900 text-slate-100">
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      value={rec.follow_up_date ?? ""}
                      onChange={(e) =>
                        onUpdateRecord({
                          ...rec,
                          follow_up_date: e.target.value,
                          updated_at: new Date().toISOString().slice(0, 10),
                        })
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={rec.notes}
                      onChange={(e) =>
                        onUpdateRecord({
                          ...rec,
                          notes: e.target.value,
                          updated_at: new Date().toISOString().slice(0, 10),
                        })
                      }
                      placeholder="Add note..."
                      className="w-full min-w-[180px] rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 placeholder:text-slate-500"
                    />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {rec.updated_at}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(rec.id)}
                      className="text-xs font-medium text-rose-400 hover:text-rose-300"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
