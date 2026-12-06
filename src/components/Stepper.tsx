"use client";

export type StepId = "profile" | "people" | "emails" | "tracker";

interface StepperProps {
  activeStep: StepId;
  onSelectStep: (step: StepId) => void;
  counts: {
    matches: number;
    drafts: number;
    tracked: number;
  };
}

const STEPS: { id: StepId; label: string; subtitle: string }[] = [
  { id: "profile", label: "1. Profile", subtitle: "CV & background" },
  { id: "people", label: "2. People", subtitle: "Ranked founders" },
  { id: "emails", label: "3. Emails", subtitle: "Grounded drafts" },
  { id: "tracker", label: "4. Tracker", subtitle: "Outreach status" },
];

export function Stepper({ activeStep, onSelectStep, counts }: StepperProps) {
  return (
    <nav aria-label="Workflow steps" className="border-b border-slate-800 bg-slate-900/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white shadow-sm">
            R
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-slate-100">
              Reachout
            </span>
            <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/30">
              Zero-Cost · Grounded
            </span>
          </div>
        </div>

        <ol className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {STEPS.map((step) => {
            const isActive = step.id === activeStep;
            const badge =
              step.id === "people" && counts.matches > 0
                ? counts.matches
                : step.id === "tracker" && counts.tracked > 0
                  ? counts.tracked
                  : null;

            return (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isActive
                      ? "bg-indigo-500/20 font-semibold text-indigo-300 ring-1 ring-indigo-500/40"
                      : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  }`}
                >
                  <span>{step.label}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                        isActive
                          ? "bg-indigo-500 text-white"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
