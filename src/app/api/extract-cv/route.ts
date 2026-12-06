import { NextResponse } from "next/server";
import { parseCvText, toTitleCase } from "@/lib/cvParser";

export async function POST(req: Request) {
  try {
    const { text } = (await req.json()) as { text?: string };
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Missing CV text" }, { status: 400 });
    }

    const fallback = parseCvText(text);
    const groqKey = process.env.GROQ_API_KEY?.trim();
    const groqModel = process.env.GROQ_MODEL?.trim() || "llama-3.1-8b-instant";

    if (!groqKey) {
      return NextResponse.json({
        profile: fallback,
        provider: "rule-based",
      });
    }

    // Optional Groq free-tier enhancement; falls back cleanly on any error
    const prompt = `Extract structured facts from this CV into strict JSON with keys:
name (string), email (string), education (string[]), previous_companies (string[]), skills (string[]), interests (string[]), city (string), target_roles (string[]).
Only include facts explicitly present in the CV text. Do not invent anything.
CV:
${text.slice(0, 4000)}`;

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: groqModel,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        profile: fallback,
        provider: "rule-based-fallback",
      });
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json({
        profile: fallback,
        provider: "rule-based-fallback",
      });
    }

    const parsed = JSON.parse(content);
    return NextResponse.json({
      profile: {
        name: parsed.name ? toTitleCase(String(parsed.name)) : fallback.name,
        email: parsed.email || fallback.email,
        education: Array.isArray(parsed.education) && parsed.education.length ? parsed.education : fallback.education,
        previous_companies: Array.isArray(parsed.previous_companies) ? parsed.previous_companies : fallback.previous_companies,
        skills: Array.isArray(parsed.skills) && parsed.skills.length ? parsed.skills : fallback.skills,
        interests: Array.isArray(parsed.interests) ? parsed.interests : fallback.interests,
        city: parsed.city || fallback.city,
        target_roles: Array.isArray(parsed.target_roles) && parsed.target_roles.length ? parsed.target_roles : fallback.target_roles,
        raw_bio: fallback.raw_bio,
      },
      provider: `groq:${groqModel}`,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to parse CV" },
      { status: 500 }
    );
  }
}
