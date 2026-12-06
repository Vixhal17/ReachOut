import type { UserProfile } from "./types";

const KNOWN_COLLEGES = [
  "IIT Madras",
  "IIT Bombay",
  "IIT Delhi",
  "IIT Kanpur",
  "IIT Kharagpur",
  "IIT Roorkee",
  "IIT Guwahati",
  "IIT Hyderabad",
  "BITS Pilani",
  "NIT Trichy",
  "NIT Surathkal",
  "IIIT Hyderabad",
  "Stanford University",
  "DTU",
  "NSUT",
  "VIT",
];

const KNOWN_COMPANIES = [
  "Ather Energy",
  "Freshworks",
  "Flipkart",
  "Razorpay",
  "Swiggy",
  "Zomato",
  "PhonePe",
  "Cred",
  "Nutanix",
  "Postman",
  "BrowserStack",
  "Zoho",
  "UIDAI",
  "AI4Bharat",
  "Recruiterbox",
  "Netmagic Solutions",
  "NTT Communications",
  "Hyperloop India",
  "KiranaKart",
  "Minjar",
  "Google",
  "Microsoft",
  "Amazon",
];

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "Go",
  "Rust",
  "Java",
  "C++",
  "GraphQL",
  "PostgreSQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Tailwind CSS",
  "LLMs",
  "PyTorch",
  "Machine Learning",
  "Distributed Systems",
];

const KNOWN_INTERESTS = [
  "AI",
  "AI Agents",
  "Sovereign AI",
  "Developer Tools",
  "SaaS",
  "EVs",
  "SpaceTech",
  "Quick Commerce",
  "FinTech",
  "Cloud Infrastructure",
  "Security",
  "Open Source",
];

const KNOWN_CITIES = [
  "Bengaluru",
  "Bangalore",
  "Mumbai",
  "Delhi",
  "NCR",
  "Gurugram",
  "Noida",
  "Chennai",
  "Hyderabad",
  "Pune",
];

export interface RoleGroup {
  category: string;
  roles: string[];
}

export const ROLE_GROUPS: RoleGroup[] = [
  {
    category: "Engineering",
    roles: [
      "Software Engineer Intern",
      "Founding Engineer Intern",
      "Full-Stack Developer Intern",
      "Frontend Developer Intern",
      "Backend Developer Intern",
      "Mobile App Developer Intern (Android/iOS/Flutter)",
      "DevOps / Cloud Intern",
      "QA / Test Automation Intern",
    ],
  },
  {
    category: "AI and data",
    roles: [
      "AI/ML Engineer Intern",
      "Data Science Intern",
      "Data Analyst Intern",
      "Data Engineer Intern",
      "Prompt / LLM Application Intern",
      "NLP / Speech Intern",
    ],
  },
  {
    category: "Product and design",
    roles: [
      "Product Management Intern",
      "Product Analyst Intern",
      "UI/UX Design Intern",
      "Graphic / Brand Design Intern",
    ],
  },
  {
    category: "Growth and business",
    roles: [
      "Growth / Marketing Intern",
      "Content / Copywriting Intern",
      "Business Development Intern",
      "Sales / Outreach Intern",
      "Customer Success / Support Intern",
      "Operations Intern",
      "Finance / Strategy Intern",
      "HR / Talent Intern",
    ],
  },
  {
    category: "Other",
    roles: ["Research Intern", "Cybersecurity Intern"],
  },
];

export const KNOWN_ROLES = ROLE_GROUPS.flatMap((g) => g.roles);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchKeywords(text: string, dictionary: string[]): string[] {
  const found: string[] = [];
  for (const term of dictionary) {
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(term)}([^a-zA-Z0-9]|$)`, "i");
    if (regex.test(text)) {
      found.push(term);
    }
  }
  return Array.from(new Set(found));
}

function normalizeCity(city: string): string {
  if (city.toLowerCase() === "bangalore") return "Bengaluru";
  return city;
}

export function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Deterministic rule- and keyword-based CV parser.
 * Works 100% offline at zero cost with no external API calls.
 */
export function parseCvText(text: string): UserProfile {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : "";

  // Heuristic: first non-empty line that doesn't contain @ or a known section header is likely the name
  const firstLine = lines[0] ?? "";
  const rawName =
    firstLine &&
    !firstLine.includes("@") &&
    firstLine.split(/\s+/).length <= 4 &&
    !/^(education|experience|skills|projects|summary|curriculum)/i.test(firstLine)
      ? firstLine
      : "";
  const name = rawName ? toTitleCase(rawName) : "";

  const education = matchKeywords(text, KNOWN_COLLEGES);
  const previous_companies = matchKeywords(text, KNOWN_COMPANIES);
  const skills = matchKeywords(text, KNOWN_SKILLS);
  const interests = matchKeywords(text, KNOWN_INTERESTS);
  const cities = matchKeywords(text, KNOWN_CITIES).map(normalizeCity);
  const target_roles = matchKeywords(text, KNOWN_ROLES);

  return {
    name,
    email,
    education,
    previous_companies,
    skills,
    interests,
    city: cities[0] ?? "",
    target_roles,
    proof_of_work_text: "",
    proof_of_work_link: "",
    raw_bio: text.slice(0, 1200),
  };
}

/**
 * Produces a fresh UserProfile from a newly uploaded CV, completely replacing
 * any previous profile fields rather than merging with old state.
 */
export function replaceProfileFromCv(
  rawText: string,
  extracted?: Partial<UserProfile>
): UserProfile {
  const base = parseCvText(rawText);
  if (!extracted) return base;

  return {
    name: extracted.name ? toTitleCase(extracted.name) : base.name,
    email: extracted.email ?? base.email,
    education: Array.isArray(extracted.education)
      ? extracted.education
      : base.education,
    previous_companies: Array.isArray(extracted.previous_companies)
      ? extracted.previous_companies
      : base.previous_companies,
    skills: Array.isArray(extracted.skills) ? extracted.skills : base.skills,
    interests: Array.isArray(extracted.interests)
      ? extracted.interests
      : base.interests,
    city: extracted.city ?? base.city,
    target_roles: Array.isArray(extracted.target_roles)
      ? extracted.target_roles
      : base.target_roles,
    proof_of_work_text: "",
    proof_of_work_link: "",
    raw_bio: base.raw_bio,
  };
}
