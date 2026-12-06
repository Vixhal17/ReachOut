import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseCvText, replaceProfileFromCv } from "@/lib/cvParser";

describe("parseCvText", () => {
  it("extracts education, companies, skills, interests, city, and target roles from sample CV", () => {
    const samplePath = path.resolve(process.cwd(), "samples/sample-cv.txt");
    const cvText = fs.readFileSync(samplePath, "utf-8");
    const parsed = parseCvText(cvText);

    expect(parsed.name).toBe("Aarav Sharma");
    expect(parsed.email).toBe("aarav.sharma.demo@example.com");
    expect(parsed.education).toContain("IIT Madras");
    expect(parsed.previous_companies).toContain("Ather Energy");
    expect(parsed.previous_companies).toContain("Freshworks");
    expect(parsed.skills).toContain("TypeScript");
    expect(parsed.skills).toContain("GraphQL");
    expect(parsed.interests).toContain("AI Agents");
    expect(parsed.city).toBe("Bengaluru");
    expect(parsed.target_roles).toContain("Founding Engineer Intern");
  });

  it("normalizes Bangalore to Bengaluru", () => {
    const parsed = parseCvText("Priya Nair\nBangalore, India\nSkills: Python, React");
    expect(parsed.city).toBe("Bengaluru");
    expect(parsed.skills).toContain("Python");
    expect(parsed.skills).toContain("React");
  });

  it("normalizes extracted names to title case", () => {
    const upper = parseCvText("AARAV SHARMA\nBengaluru\nSkills: TypeScript");
    const lower = parseCvText("priya nair\nMumbai\nSkills: Python");
    expect(upper.name).toBe("Aarav Sharma");
    expect(lower.name).toBe("Priya Nair");
  });

  it("replaces all old profile fields completely when a new CV is uploaded", () => {
    const firstCv = fs.readFileSync(
      path.resolve(process.cwd(), "samples/sample-cv.txt"),
      "utf-8"
    );
    const firstProfile = replaceProfileFromCv(firstCv);
    expect(firstProfile.education).toContain("IIT Madras");
    expect(firstProfile.previous_companies).toContain("Ather Energy");

    const secondCv = "Rohan Mehta\nMumbai, India\nBITS Pilani\nSkills: Go, Docker";
    const secondProfile = replaceProfileFromCv(secondCv);

    expect(secondProfile.name).toBe("Rohan Mehta");
    expect(secondProfile.city).toBe("Mumbai");
    expect(secondProfile.education).toEqual(["BITS Pilani"]);
    expect(secondProfile.previous_companies).toEqual([]);
    expect(secondProfile.skills).toEqual(["Go", "Docker"]);
    expect(secondProfile.proof_of_work_text).toBe("");
    expect(secondProfile.proof_of_work_link).toBe("");
  });
});
