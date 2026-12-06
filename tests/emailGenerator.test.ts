import { describe, it, expect, vi, afterEach } from "vitest";
import {
  buildAllowedFactsList,
  checkFlaggedPhrases,
  checkNoInventedFacts,
  generateEmail,
  lintEmailFormatting,
} from "@/lib/emailGenerator";
import { POST as rephrasePost } from "@/app/api/rephrase-email/route";
import { scoreMatch } from "@/lib/matcher";
import type { Startup, UserProfile } from "@/lib/types";

const profile: UserProfile = {
  name: "Aarav Sharma",
  email: "aarav@example.com",
  education: ["IIT Madras"],
  previous_companies: ["Ather Energy"],
  skills: ["TypeScript", "React", "Next.js"],
  interests: ["EVs"],
  city: "Bengaluru",
  target_roles: ["Founding Engineer Intern"],
};

const startup: Startup = {
  company: "Exponent Energy",
  website: "https://www.exponent.energy",
  domain: "exponent.energy",
  sector: "EV / DeepTech",
  stage: "Series B",
  city: "Bengaluru",
  one_line: "15-minute rapid-charging battery packs for commercial EVs.",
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
};

describe("emailGenerator & no-invented-facts check", () => {
  it("generates a short (<120 words) email with zero flagged entities", () => {
    const match = scoreMatch(profile, startup, startup.founders[0]);
    const email = generateEmail(match, profile, "direct");

    expect(email.wordCount).toBeLessThan(120);
    expect(email.flaggedEntities).toEqual([]);
    expect(email.flaggedPhrases).toEqual([]);
    expect(email.lintWarnings).toEqual([]);
    expect(email.body).not.toContain("I've been following");
    expect(email.body).toContain("I came across");
    expect(email.factsUsed.length).toBeGreaterThanOrEqual(3);
  });

  it("flags an invented company or college not present in allowed facts", () => {
    const match = scoreMatch(profile, startup, startup.founders[0]);
    const allowed = buildAllowedFactsList(match, profile);
    const tampered = "Hi Arun, I saw you worked at Google and studied at MIT.";
    const flagged = checkNoInventedFacts(tampered, allowed);

    expect(flagged).toContain("Google");
    expect(flagged).toContain("MIT");
  });

  it("flags ungrounded flattery phrases unless backed by a fact", () => {
    const text = "Hi Arun, I've been following Exponent Energy and I love your work. Big fan!";
    expect(checkFlaggedPhrases(text, ["Exponent Energy"])).toEqual([
      "I've been following",
      "I love",
      "big fan",
    ]);
    expect(
      checkFlaggedPhrases("I love EVs", ["I love EVs"])
    ).toEqual([]);
  });

  it("lints stray punctuation, empty brackets, and double periods", () => {
    const bad = "Hi Arun , I built () at Exponent Energy..";
    const warnings = lintEmailFormatting(bad);
    expect(warnings.length).toBe(3);
  });

  it("produces three different subjects for three different roles", () => {
    const match = scoreMatch(profile, startup, startup.founders[0]);
    const roles = ["Backend Engineer", "AI Engineer Intern", "Product Designer"];
    const subjects = roles.map(
      (role) => generateEmail(match, { ...profile, target_roles: [role] }, "direct", role).subject
    );

    expect(new Set(subjects).size).toBe(3);
    expect(subjects[0]).toContain("Backend Engineer");
    expect(subjects[1]).toContain("AI Engineer Intern");
    expect(subjects[2]).toContain("Product Designer");
  });

  describe("rephrase-email role guard", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      delete process.env.GROQ_API_KEY;
    });

    it("rejects a mocked rephrase that changes the locked role and returns the template version", async () => {
      process.env.GROQ_API_KEY = "test-key";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    subject: "Founding Engineer Intern — Exponent Energy",
                    body: "Hi Arun, I'd love to join as a Founding Engineer Intern.",
                  }),
                },
              },
            ],
          }),
        })
      );

      const originalSubject = "Backend Engineer — Exponent Energy";
      const originalBody =
        "Hi Arun, I came across Exponent Energy and would like to contribute as a Backend Engineer.";

      const req = new Request("http://localhost/api/rephrase-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: originalSubject,
          body: originalBody,
          tone: "direct",
          allowedFacts: ["Arun Vinayak", "Exponent Energy", "Backend Engineer"],
          selectedRole: "Backend Engineer",
        }),
      });

      const res = await rephrasePost(req);
      const data = await res.json();

      expect(data.provider).toBe("template-fallback-role-guard");
      expect(data.subject).toBe(originalSubject);
      expect(data.body).toBe(originalBody);
      expect(data.rejectedRoles).toContain("Founding Engineer Intern");
    });
  });
});
