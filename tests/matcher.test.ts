import { describe, it, expect } from "vitest";
import { rankMatches, scoreMatch } from "@/lib/matcher";
import type { Startup, UserProfile } from "@/lib/types";

const mockProfile: UserProfile = {
  name: "Aarav Sharma",
  email: "aarav@example.com",
  education: ["IIT Madras"],
  previous_companies: ["Ather Energy"],
  skills: ["TypeScript", "GraphQL"],
  interests: ["EVs", "Developer Tools"],
  city: "Bengaluru",
  target_roles: ["Founding Engineer Intern"],
};

const mockStartups: Startup[] = [
  {
    company: "Exponent Energy",
    website: "https://www.exponent.energy",
    domain: "exponent.energy",
    sector: "EV / DeepTech",
    stage: "Series B",
    city: "Bengaluru",
    one_line: "15-minute rapid-charging battery packs for EVs.",
    why_interesting: "Ex-Ather Energy leaders solving EV fast charging.",
    founders: [
      {
        name: "Arun Vinayak",
        role: "Co-founder & CEO",
        college: "IIT Madras",
        previous_companies: ["Ather Energy"],
        profile_url: null,
        source_url: "https://www.exponent.energy",
      },
    ],
    sources: ["https://www.exponent.energy"],
    last_verified_at: "2026-12-06",
  },
  {
    company: "Other Co",
    website: "https://other.example.com",
    domain: "other.example.com",
    sector: "FinTech",
    stage: "Seed",
    city: "Mumbai",
    one_line: "Payments platform.",
    why_interesting: "Fast growing payments.",
    founders: [
      {
        name: "Founder Two",
        role: "Co-founder",
        college: null,
        previous_companies: [],
        profile_url: null,
        source_url: "https://other.example.com",
      },
    ],
    sources: ["https://other.example.com"],
    last_verified_at: "2026-12-06",
  },
];

describe("matcher", () => {
  it("scores shared college, shared company, city, and interest accurately", () => {
    const match = scoreMatch(
      mockProfile,
      mockStartups[0],
      mockStartups[0].founders[0]
    );
    expect(match.score.shared_college).toBe(30);
    expect(match.score.shared_company).toBe(30);
    expect(match.score.city_match).toBe(10);
    expect(match.score.role_fit).toBe(5);
    expect(match.reason).toContain("IIT Madras");
    expect(match.reason).toContain("Ather Energy");
  });

  it("ranks higher-matching founders first", () => {
    const ranked = rankMatches(mockProfile, mockStartups);
    expect(ranked[0].founder.name).toBe("Arun Vinayak");
    expect(ranked[0].score.total).toBeGreaterThan(ranked[1].score.total);
  });
});
