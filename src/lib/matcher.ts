import { MATCHING_WEIGHTS } from "@/config/matchingWeights";
import type {
  Founder,
  MatchResult,
  ScoreBreakdown,
  Startup,
  UserProfile,
} from "./types";

function normalize(s: string): string {
  return s.trim().toLowerCase();
}

function intersectNormalized(a: string[], b: string[]): string[] {
  const setB = new Set(b.map(normalize));
  return a.filter((item) => setB.has(normalize(item)));
}

function overlapKeywords(userTerms: string[], targetText: string): string[] {
  const lower = targetText.toLowerCase();
  return userTerms.filter((term) => {
    const t = normalize(term);
    return t.length >= 2 && lower.includes(t);
  });
}

/**
 * Computes an explainable weighted score and a strictly grounded one-line reason
 * using ONLY facts present in both the user's profile and the founder/startup DB record.
 */
export function scoreMatch(
  profile: UserProfile,
  startup: Startup,
  founder: Founder
): MatchResult {
  // 1. Shared college
  const sharedColleges = founder.college
    ? intersectNormalized(profile.education, [founder.college])
    : [];
  const shared_college =
    sharedColleges.length > 0 ? MATCHING_WEIGHTS.shared_college : 0;

  // 2. Shared previous company
  const sharedCompanies = intersectNormalized(
    profile.previous_companies,
    founder.previous_companies
  );
  const shared_company =
    sharedCompanies.length > 0 ? MATCHING_WEIGHTS.shared_company : 0;

  // 3. Skill / sector overlap
  const startupCorpus = `${startup.sector} ${startup.one_line} ${startup.why_interesting}`;
  const matchedSkills = overlapKeywords(profile.skills, startupCorpus);
  const skill_sector_overlap =
    matchedSkills.length > 0
      ? Math.min(
          MATCHING_WEIGHTS.skill_sector_overlap,
          matchedSkills.length * 5
        )
      : 0;

  // 4. Interest overlap
  const matchedInterests = overlapKeywords(profile.interests, startupCorpus);
  const interest_overlap =
    matchedInterests.length > 0
      ? Math.min(
          MATCHING_WEIGHTS.interest_overlap,
          matchedInterests.length * 5
        )
      : 0;

  // 5. City match
  const cityMatch =
    Boolean(profile.city) &&
    normalize(profile.city) === normalize(startup.city);
  const city_match = cityMatch ? MATCHING_WEIGHTS.city_match : 0;

  // 6. Role fit (early-stage / intern-friendly or matching engineering leadership)
  const founderRole = (founder.role ?? "").toLowerCase();
  const hasTechFounder =
    founderRole.includes("cto") ||
    founderRole.includes("ceo") ||
    founderRole.includes("co-founder");
  const matchedRoles = profile.target_roles.filter((r) =>
    r.toLowerCase().includes("engineer")
  );
  const role_fit =
    hasTechFounder && matchedRoles.length > 0 ? MATCHING_WEIGHTS.role_fit : 0;

  const total =
    shared_college +
    shared_company +
    skill_sector_overlap +
    interest_overlap +
    city_match +
    role_fit;

  const score: ScoreBreakdown = {
    shared_college,
    shared_company,
    skill_sector_overlap,
    interest_overlap,
    city_match,
    role_fit,
    total,
  };

  // Build grounded one-line reason strictly from shared facts
  const clauses: string[] = [];
  if (sharedColleges.length > 0) {
    clauses.push(`Both studied at ${sharedColleges[0]}`);
  }
  if (sharedCompanies.length > 0) {
    clauses.push(
      `they previously worked at ${sharedCompanies[0]}, which is on your CV`
    );
  }
  if (matchedSkills.length > 0) {
    clauses.push(
      `your ${matchedSkills.slice(0, 2).join(" & ")} skills align with ${startup.company}'s ${startup.sector} focus`
    );
  } else if (matchedInterests.length > 0) {
    clauses.push(
      `aligns with your interest in ${matchedInterests.slice(0, 2).join(" & ")}`
    );
  }
  if (cityMatch) {
    clauses.push(`both based in ${startup.city}`);
  }

  const reason =
    clauses.length > 0
      ? clauses.join("; ") + "."
      : `Active ${startup.stage} startup in ${startup.city} (${startup.sector}).`;

  return {
    id: `${startup.company}::${founder.name}`,
    founder,
    startup,
    score,
    reason,
    shared_facts: {
      colleges: sharedColleges,
      companies: sharedCompanies,
      skills_sectors: matchedSkills,
      interests: matchedInterests,
      city: cityMatch ? startup.city : null,
      roles: matchedRoles,
    },
  };
}

export function rankMatches(
  profile: UserProfile,
  startups: Startup[]
): MatchResult[] {
  const results: MatchResult[] = [];
  for (const startup of startups) {
    for (const founder of startup.founders) {
      results.push(scoreMatch(profile, startup, founder));
    }
  }
  return results.sort((a, b) => b.score.total - a.score.total);
}
