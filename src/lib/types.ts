export type EmailStatus =
  | "valid"
  | "risky"
  | "catch-all"
  | "invalid"
  | "unverified"
  | "unverified (MX ok)"
  | "unverified (DNS error)";

export type EmailConfidence = "high" | "medium" | "low";

export interface EmailCandidate {
  address: string;
  source: "public_page" | "pattern";
  confidence: EmailConfidence;
  status: EmailStatus;
  reason?: string;
}

export interface Founder {
  name: string;
  role: string | null;
  college: string | null;
  previous_companies: string[];
  profile_url: string | null;
  source_url: string;
  email_candidates?: EmailCandidate[];
}

export interface Startup {
  company: string;
  website: string;
  domain: string;
  sector: string;
  stage: string;
  city: string;
  one_line: string;
  why_interesting: string;
  founders: Founder[];
  sources: string[];
  last_verified_at: string;
}

export interface UserProfile {
  name: string;
  email: string;
  education: string[];
  previous_companies: string[];
  skills: string[];
  interests: string[];
  city: string;
  target_roles: string[];
  proof_of_work_text?: string;
  proof_of_work_link?: string;
  raw_bio?: string;
}

export interface ScoreBreakdown {
  shared_college: number;
  shared_company: number;
  skill_sector_overlap: number;
  interest_overlap: number;
  city_match: number;
  role_fit: number;
  total: number;
}

export interface MatchResult {
  id: string; // `${company}::${founder.name}`
  founder: Founder;
  startup: Startup;
  score: ScoreBreakdown;
  reason: string;
  shared_facts: {
    colleges: string[];
    companies: string[];
    skills_sectors: string[];
    interests: string[];
    city: string | null;
    roles: string[];
  };
}

export type OutreachStatus =
  | "Draft"
  | "Test-sent"
  | "Contacted"
  | "Replied"
  | "Follow-up due"
  | "Closed";

export interface OutreachRecord {
  id: string;
  founder_name: string;
  company: string;
  status: OutreachStatus;
  subject: string;
  body: string;
  notes: string;
  updated_at: string;
  follow_up_date?: string;
}
