import type { MatchResult, UserProfile } from "./types";

export type ToneVariant = "direct" | "warm" | "builder";

export interface FactClaim {
  claim: string;
  source: "user_profile" | "startup_db" | "shared";
  detail: string;
}

export interface GeneratedEmail {
  subject: string;
  body: string;
  tone: ToneVariant;
  selectedRole: string;
  missingRole: boolean;
  wordCount: number;
  factsUsed: FactClaim[];
  flaggedEntities: string[];
  flaggedPhrases: string[];
  lintWarnings: string[];
}

const FLAGGED_PHRASES = ["I've been following", "I love", "big fan"] as const;

const COMMON_CAPITALIZED_WORDS = new Set([
  "Hi",
  "Hello",
  "Hey",
  "Dear",
  "Best",
  "Thanks",
  "Thank",
  "Regards",
  "Sincerely",
  "I",
  "I'm",
  "I've",
  "We",
  "My",
  "Our",
  "Your",
  "At",
  "In",
  "On",
  "For",
  "With",
  "From",
  "Could",
  "Would",
  "Can",
  "If",
  "Open",
  "Quick",
  "Re",
  "Role",
  "Intern",
  "Founding",
  "Engineer",
  "Engineering",
  "Software",
  "Full-Stack",
  "Backend",
  "Frontend",
  "AI",
  "ML",
  "SaaS",
  "EV",
  "EVs",
  "API",
  "APIs",
  "LLM",
  "LLMs",
  "GPU",
  "SOC",
  "GraphQL",
  "TypeScript",
  "React",
  "Python",
  "Next.js",
  "Node.js",
  "PostgreSQL",
  "Docker",
  "Co-founder",
  "CEO",
  "CTO",
  "COO",
  "India",
  "Note",
  "Noticed",
  "Hope",
  "What",
  "Shipping",
  "Building",
  "Both",
  "Looking",
  "Recently",
]);

/**
 * Checks for generic flattery/ungrounded phrases ("I've been following", "I love", "big fan")
 * and warns unless a matching fact exists in the allowed facts list.
 */
export function checkFlaggedPhrases(
  text: string,
  allowedFacts: string[]
): string[] {
  const lowerText = text.toLowerCase();
  const lowerFacts = allowedFacts.filter(Boolean).map((f) => f.toLowerCase());
  const warnings: string[] = [];

  for (const phrase of FLAGGED_PHRASES) {
    const lowPhrase = phrase.toLowerCase();
    if (lowerText.includes(lowPhrase)) {
      const backedByFact = lowerFacts.some((fact) => fact.includes(lowPhrase));
      if (!backedByFact) {
        warnings.push(phrase);
      }
    }
  }

  return warnings;
}

/**
 * Lints email text for formatting issues: double periods, empty brackets, and stray punctuation.
 */
export function lintEmailFormatting(text: string): string[] {
  const warnings: string[] = [];

  if (/\.\./.test(text)) {
    warnings.push("Double period (..) detected");
  }
  if (/\(\s*\)|\[\s*\]|\{\s*\}/.test(text)) {
    warnings.push("Empty brackets detected");
  }
  if (/[ \t]+[.,;!?]|\.,|,\./.test(text)) {
    warnings.push("Stray punctuation or space before punctuation detected");
  }

  return warnings;
}

const ROLE_TITLE_REGEX =
  /\b(?:(?:Founding|Software|Full[- ]Stack|Backend|Frontend|AI|ML|Machine Learning|Data|Product|Systems|Platform|DevOps|Cloud|Mobile|Security|Research|Staff|Senior|Junior|Principal)\s+){0,3}(?:Engineer(?:ing)?\s+Intern|Engineer|Developer|Intern|Architect|Scientist|Manager|Designer|Analyst|Lead)\b/gi;

/**
 * Validates that any role/title phrase in the rephrased output matches `selectedRole`
 * (and that `selectedRole` itself is preserved). Rejects altered or newly introduced job titles.
 */
export function validateRephrasedRole(
  text: string,
  selectedRole: string
): { valid: boolean; foundRoles: string[] } {
  const locked = selectedRole.trim();
  if (!locked) return { valid: true, foundRoles: [] };

  const lockedLower = locked.toLowerCase();
  const matches = text.match(ROLE_TITLE_REGEX) ?? [];
  const mismatched = new Set<string>();

  for (const m of matches) {
    const clean = m.trim();
    const low = clean.toLowerCase();
    // Allow exact match or a direct substring of the locked role (e.g. "Engineer" inside "Backend Engineer")
    if (low === lockedLower || lockedLower.includes(low)) {
      continue;
    }
    mismatched.add(clean);
  }

  const hasLockedRole = text.toLowerCase().includes(lockedLower);
  const valid = hasLockedRole && mismatched.size === 0;

  return {
    valid,
    foundRoles: Array.from(mismatched),
  };
}

/**
 * Post-check validator: finds capitalized multi-word or proper-noun entities
 * in the email text and flags any that do not appear in the verified facts list.
 */
export function checkNoInventedFacts(
  text: string,
  allowedFacts: string[]
): string[] {
  const normalizedFacts = allowedFacts
    .filter(Boolean)
    .map((f) => f.toLowerCase());

  const isAllowed = (entity: string): boolean => {
    const low = entity.toLowerCase();
    if (COMMON_CAPITALIZED_WORDS.has(entity)) return true;
    return normalizedFacts.some(
      (fact) => fact.includes(low) || low.includes(fact)
    );
  };

  const matches =
    text.match(/\b[A-Z][a-zA-Z0-9.+-]*(?:\s+[A-Z][a-zA-Z0-9.+-]*)*\b/g) ?? [];

  const flagged = new Set<string>();
  for (const m of matches) {
    if (isAllowed(m)) continue;
    const words = m.split(/\s+/);
    const allWordsCommon = words.every((w) => COMMON_CAPITALIZED_WORDS.has(w));
    if (allWordsCommon) continue;

    const trimmed = words
      .filter((w) => !COMMON_CAPITALIZED_WORDS.has(w))
      .join(" ");
    if (trimmed && !isAllowed(trimmed)) {
      flagged.add(trimmed);
    }
  }

  return Array.from(flagged);
}

export function buildAllowedFactsList(
  match: MatchResult,
  profile: UserProfile
): string[] {
  return [
    profile.name,
    profile.city,
    profile.proof_of_work_text ?? "",
    profile.proof_of_work_link ?? "",
    ...profile.education,
    ...profile.previous_companies,
    ...profile.skills,
    ...profile.interests,
    ...profile.target_roles,
    match.founder.name,
    match.founder.role ?? "",
    match.founder.college ?? "",
    ...match.founder.previous_companies,
    match.startup.company,
    match.startup.city,
    match.startup.sector,
    match.startup.stage,
    match.startup.one_line,
  ].filter(Boolean);
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Formats the DB `one_line` into a clean sentence clause with no slashes or stray parentheses.
 */
function cleanOneLineClause(oneLine: string): string {
  return oneLine
    .replace(/[()]/g, "")
    .replace(/\s*\/\s*/g, " and ")
    .replace(/\.+$/, "")
    .trim();
}

export function generateEmail(
  match: MatchResult,
  profile: UserProfile,
  tone: ToneVariant = "direct",
  selectedRoleOverride?: string
): GeneratedEmail {
  const firstName = match.founder.name.split(/\s+/)[0] || match.founder.name;
  const senderName = profile.name || "Candidate";
  const selectedRole = (selectedRoleOverride ?? profile.target_roles[0] ?? "").trim();
  const company = match.startup.company;

  if (!selectedRole) {
    return {
      subject: "",
      body: "",
      tone,
      selectedRole: "",
      missingRole: true,
      wordCount: 0,
      factsUsed: [],
      flaggedEntities: [],
      flaggedPhrases: [],
      lintWarnings: [],
    };
  }
  const oneLineClause = cleanOneLineClause(match.startup.one_line);
  const lowerOneLine =
    oneLineClause.charAt(0).toLowerCase() + oneLineClause.slice(1);

  const factsUsed: FactClaim[] = [
    {
      claim: `${match.founder.name} (${match.founder.role ?? "Founder"}) at ${company}`,
      source: "startup_db",
      detail: match.founder.source_url,
    },
    {
      claim: `${company}: ${match.startup.one_line}`,
      source: "startup_db",
      detail: match.startup.sources[0] ?? match.startup.website,
    },
  ];

  const connectionParts: string[] = [];
  if (match.shared_facts.colleges.length > 0) {
    const col = match.shared_facts.colleges[0];
    connectionParts.push(`we're both from ${col}`);
    factsUsed.push({
      claim: `Shared education: ${col}`,
      source: "shared",
      detail: `In your profile & ${match.founder.name}'s record`,
    });
  }
  if (match.shared_facts.companies.length > 0) {
    const comp = match.shared_facts.companies[0];
    connectionParts.push(`I previously worked at ${comp} as well`);
    factsUsed.push({
      claim: `Shared company: ${comp}`,
      source: "shared",
      detail: `In your CV & ${match.founder.name}'s prior experience`,
    });
  }

  const topSkills = profile.skills.slice(0, 3);
  if (topSkills.length > 0) {
    factsUsed.push({
      claim: `Your skills: ${topSkills.join(", ")}`,
      source: "user_profile",
      detail: "Extracted from your profile",
    });
  }
  if (match.shared_facts.city) {
    factsUsed.push({
      claim: `Location match: ${match.shared_facts.city}`,
      source: "shared",
      detail: `Both in ${match.shared_facts.city}`,
    });
  }

  const powText = profile.proof_of_work_text?.trim();
  const powLink = profile.proof_of_work_link?.trim();
  let powLine = "";
  if (powText || powLink) {
    if (powText && powLink) {
      powLine = ` Recently I built ${powText.replace(/\.+$/, "")} (${powLink}).`;
    } else if (powText) {
      powLine = ` Recently I built ${powText.replace(/\.+$/, "")}.`;
    } else if (powLink) {
      powLine = ` You can see my recent work at ${powLink}.`;
    }
    factsUsed.push({
      claim: `Proof of work: ${[powText, powLink].filter(Boolean).join(" — ")}`,
      source: "user_profile",
      detail: "Added in your profile",
    });
  }

  const connectionLine =
    connectionParts.length > 0
      ? `Noticed ${connectionParts.join(" and ")}. `
      : "";

  const skillsPhrase =
    topSkills.length > 0 ? `with ${topSkills.join(", ")}` : "across the stack";

  const cityPhrase = match.shared_facts.city
    ? ` in ${match.shared_facts.city}`
    : "";

  let subject = "";
  let body = "";

  if (tone === "direct") {
    subject = `${selectedRole} — ${company}`;
    body = `Hi ${firstName},

${connectionLine}I came across ${company}, which builds ${lowerOneLine}.

I work ${skillsPhrase}${cityPhrase} and am looking for a ${selectedRole} role.${powLine}

If you're open to it, could I send over a short note on how I could contribute to your engineering roadmap?

Best,
${senderName}`;
  } else if (tone === "warm") {
    subject = `Quick note from ${senderName} — ${selectedRole}`;
    body = `Hi ${firstName},

Hope your week is going well. ${connectionLine}I came across ${company} and its focus on ${lowerOneLine}.

I have hands-on experience ${skillsPhrase}${cityPhrase} and would value contributing as a ${selectedRole}.${powLine}

Would you be open to me sharing a quick 3-bullet note if you're hiring for this role?

Thanks,
${senderName}`;
  } else {
    subject = `Shipping at ${company} — ${selectedRole}`;
    body = `Hi ${firstName},

${connectionLine}I came across ${company} and what you're building for ${lowerOneLine}.

I build ${skillsPhrase}${cityPhrase} and want to join an early team as a ${selectedRole}.${powLine}

Open to taking a quick look at my work if you're looking for a ${selectedRole}?

Best,
${senderName}`;
  }

  const allowedFacts = buildAllowedFactsList(match, profile);
  const fullText = `${subject}\n${body}`;

  return {
    subject,
    body,
    tone,
    selectedRole,
    missingRole: false,
    wordCount: countWords(body),
    factsUsed,
    flaggedEntities: checkNoInventedFacts(fullText, allowedFacts),
    flaggedPhrases: checkFlaggedPhrases(fullText, allowedFacts),
    lintWarnings: lintEmailFormatting(fullText),
  };
}
