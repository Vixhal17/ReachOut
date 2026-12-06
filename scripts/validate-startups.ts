import fs from "node:fs";
import path from "node:path";
import type { Startup } from "../src/lib/types";

const DATA_PATH = path.resolve(process.cwd(), "data/startups.json");

function isValidUrl(val: unknown): val is string {
  if (typeof val !== "string" || !val.trim()) return false;
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateStartups(data: unknown): {
  errors: string[];
  warnings: string[];
  totalStartups: number;
  totalFounders: number;
  fullyFilledCount: number;
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Array.isArray(data)) {
    return {
      errors: ["Root JSON must be an array of startups."],
      warnings,
      totalStartups: 0,
      totalFounders: 0,
      fullyFilledCount: 0,
    };
  }

  const seenCompanies = new Set<string>();
  const seenDomains = new Set<string>();
  let totalFounders = 0;
  let fullyFilledCount = 0;

  data.forEach((raw, idx) => {
    const item = raw as Partial<Startup>;
    const label = item.company ? `"${item.company}"` : `index ${idx}`;

    const requiredStrings: Array<keyof Startup> = [
      "company",
      "website",
      "domain",
      "sector",
      "stage",
      "city",
      "one_line",
      "why_interesting",
      "last_verified_at",
    ];
    for (const key of requiredStrings) {
      if (typeof item[key] !== "string" || !(item[key] as string).trim()) {
        errors.push(`${label}: missing or empty required string "${key}".`);
      }
    }

    if (!isValidUrl(item.website)) {
      errors.push(`${label}: invalid "website" URL.`);
    }

    const normCompany = (item.company || "").trim().toLowerCase();
    if (normCompany) {
      if (seenCompanies.has(normCompany)) {
        errors.push(`${label}: duplicate company name.`);
      }
      seenCompanies.add(normCompany);
    }

    const normDomain = (item.domain || "").trim().toLowerCase();
    if (normDomain) {
      if (seenDomains.has(normDomain)) {
        errors.push(`${label}: duplicate domain "${normDomain}".`);
      }
      seenDomains.add(normDomain);
    }

    if (!Array.isArray(item.sources) || item.sources.length === 0) {
      errors.push(`${label}: missing "sources" array (must have >= 1 source URL).`);
    } else {
      item.sources.forEach((s, sIdx) => {
        if (!isValidUrl(s)) {
          errors.push(`${label}: invalid source URL at sources[${sIdx}].`);
        }
      });
    }

    if (!Array.isArray(item.founders) || item.founders.length === 0) {
      errors.push(`${label}: must have at least 1 founder.`);
    } else {
      let startupRich = true;
      item.founders.forEach((f, fIdx) => {
        totalFounders++;
        const fLabel = `${label} -> founder[${fIdx}] (${f?.name ?? "unnamed"})`;
        if (!f || typeof f.name !== "string" || !f.name.trim()) {
          errors.push(`${fLabel}: missing founder name.`);
        }
        if (!isValidUrl(f?.source_url)) {
          errors.push(`${fLabel}: missing or invalid "source_url".`);
        }
        if (!Array.isArray(f?.previous_companies)) {
          errors.push(`${fLabel}: "previous_companies" must be an array.`);
        }
        if (!f?.college) {
          startupRich = false;
          warnings.push(`${fLabel}: college is null (unverified).`);
        }
      });
      if (startupRich) {
        fullyFilledCount++;
      }
    }
  });

  return {
    errors,
    warnings,
    totalStartups: data.length,
    totalFounders,
    fullyFilledCount,
  };
}

if (require.main === module) {
  const raw = fs.readFileSync(DATA_PATH, "utf-8");
  const parsed = JSON.parse(raw);
  const res = validateStartups(parsed);

  console.log(`Startups: ${res.totalStartups}`);
  console.log(`Founders: ${res.totalFounders}`);
  console.log(`Richly filled (all founder colleges verified): ${res.fullyFilledCount}`);
  if (res.warnings.length > 0) {
    console.log(`\nWarnings (${res.warnings.length}):`);
    res.warnings.forEach((w) => console.log(`  - ${w}`));
  }
  if (res.errors.length > 0) {
    console.error(`\nErrors (${res.errors.length}):`);
    res.errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }
  console.log("\nSchema validation PASSED.");
}
