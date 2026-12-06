"use client";

import { useEffect, useMemo, useState } from "react";
import startupsData from "../../data/startups.json";
import { EmailStep } from "@/components/EmailStep";
import { PeopleStep } from "@/components/PeopleStep";
import { ProfileDrawer } from "@/components/ProfileDrawer";
import { ProfileStep } from "@/components/ProfileStep";
import { Stepper, type StepId } from "@/components/Stepper";
import { TrackerStep } from "@/components/TrackerStep";
import { rankMatches } from "@/lib/matcher";
import type {
  MatchResult,
  OutreachRecord,
  Startup,
  UserProfile,
} from "@/lib/types";

const DEFAULT_PROFILE: UserProfile = {
  name: "",
  email: "",
  education: [],
  previous_companies: [],
  skills: [],
  interests: [],
  city: "",
  target_roles: [],
  proof_of_work_text: "",
  proof_of_work_link: "",
};

const STORAGE_OUTREACH_KEY = "mapped_india_outreach_v1";
const STORAGE_PROFILE_KEY = "mapped_india_profile_v1";
const STORAGE_DRAFTS_KEY = "mapped_india_email_drafts_v1";

export default function HomePage() {
  const startups = startupsData as Startup[];
  const [activeStep, setActiveStep] = useState<StepId>("profile");
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [inspectedMatch, setInspectedMatch] = useState<MatchResult | null>(
    null
  );
  const [selectedMatchForEmail, setSelectedMatchForEmail] =
    useState<MatchResult | null>(null);
  const [outreach, setOutreach] = useState<OutreachRecord[]>([]);

  // Hydrate outreach from localStorage and profile from sessionStorage
  useEffect(() => {
    try {
      const savedOutreach = localStorage.getItem(STORAGE_OUTREACH_KEY);
      if (savedOutreach) setOutreach(JSON.parse(savedOutreach));
      // Clean up any legacy profile data in localStorage
      localStorage.removeItem(STORAGE_PROFILE_KEY);

      const savedProfile = sessionStorage.getItem(STORAGE_PROFILE_KEY);
      if (savedProfile) setProfile(JSON.parse(savedProfile));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateProfile = (next: UserProfile) => {
    setProfile(next);
    try {
      sessionStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleStartOver = () => {
    setProfile(DEFAULT_PROFILE);
    setInspectedMatch(null);
    setSelectedMatchForEmail(null);
    setActiveStep("profile");
    try {
      sessionStorage.removeItem(STORAGE_PROFILE_KEY);
      sessionStorage.removeItem(STORAGE_DRAFTS_KEY);
    } catch {
      // Ignore
    }
  };

  const persistOutreach = (next: OutreachRecord[]) => {
    setOutreach(next);
    try {
      localStorage.setItem(STORAGE_OUTREACH_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleClearTracker = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Clear all outreach tracker records? This cannot be undone.")
    ) {
      return;
    }
    setOutreach([]);
    try {
      localStorage.removeItem(STORAGE_OUTREACH_KEY);
    } catch {
      // Ignore
    }
  };

  const handleSaveOutreach = (record: OutreachRecord) => {
    const exists = outreach.some((r) => r.id === record.id);
    const next = exists
      ? outreach.map((r) => (r.id === record.id ? record : r))
      : [record, ...outreach];
    persistOutreach(next);
  };

  const handleDeleteOutreach = (id: string) => {
    persistOutreach(outreach.filter((r) => r.id !== id));
  };

  const matches = useMemo(
    () => rankMatches(profile, startups),
    [profile, startups]
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Stepper
        activeStep={activeStep}
        onSelectStep={setActiveStep}
        counts={{
          matches: matches.length,
          drafts: outreach.filter((r) => r.status === "Draft").length,
          tracked: outreach.length,
        }}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {activeStep === "profile" && (
          <ProfileStep
            profile={profile}
            onChange={updateProfile}
            onStartOver={handleStartOver}
            onContinue={() => setActiveStep("people")}
          />
        )}

        {activeStep === "people" && (
          <PeopleStep
            matches={matches}
            onInspect={(m) => setInspectedMatch(m)}
            onDraftEmail={(m) => {
              setInspectedMatch(null);
              setSelectedMatchForEmail(m);
              setActiveStep("emails");
            }}
          />
        )}

        {activeStep === "emails" && (
          <EmailStep
            match={selectedMatchForEmail}
            profile={profile}
            onSaveOutreach={handleSaveOutreach}
            onGoToPeople={() => setActiveStep("people")}
            onGoToProfile={() => setActiveStep("profile")}
          />
        )}

        {activeStep === "tracker" && (
          <TrackerStep
            records={outreach}
            onUpdateRecord={handleSaveOutreach}
            onDeleteRecord={handleDeleteOutreach}
            onClearTracker={handleClearTracker}
          />
        )}
      </main>

      <ProfileDrawer
        match={inspectedMatch}
        onClose={() => setInspectedMatch(null)}
        onDraftEmail={(m) => {
          setInspectedMatch(null);
          setSelectedMatchForEmail(m);
          setActiveStep("emails");
        }}
      />
    </div>
  );
}
