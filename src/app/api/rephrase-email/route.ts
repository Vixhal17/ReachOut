import { NextResponse } from "next/server";
import {
  checkNoInventedFacts,
  validateRephrasedRole,
} from "@/lib/emailGenerator";

export async function POST(req: Request) {
  try {
    const { subject, body, tone, allowedFacts, selectedRole } =
      (await req.json()) as {
        subject?: string;
        body?: string;
        tone?: string;
        allowedFacts?: string[];
        selectedRole?: string;
      };

    if (!subject || !body) {
      return NextResponse.json(
        { error: "Subject and body are required." },
        { status: 400 }
      );
    }

    const lockedRole = selectedRole?.trim() || "";
    const groqKey = process.env.GROQ_API_KEY?.trim();
    const groqModel = process.env.GROQ_MODEL?.trim() || "llama-3.1-8b-instant";

    if (!groqKey) {
      return NextResponse.json({
        subject,
        body,
        provider: "template-only",
        flaggedEntities: checkNoInventedFacts(
          `${subject}\n${body}`,
          allowedFacts ?? []
        ),
      });
    }

    const prompt = `Rephrase this cold email in a ${tone || "direct"} tone.
HARD RULES:
1. Keep it under 110 words.
2. Do NOT add any new company names, colleges, skills, projects, metrics, or facts that are not already in the original email.
3. Locked target role: "${lockedRole}". Use this exact role verbatim and do NOT introduce, substitute, or change any job title or role.
4. Keep one low-commitment ask. No fake flattery.
5. Return strict JSON with keys "subject" and "body".

Original Subject: ${subject}
Original Body:
${body}`;

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: groqModel,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        subject,
        body,
        provider: "template-fallback",
        flaggedEntities: [],
      });
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json({
        subject,
        body,
        provider: "template-fallback",
        flaggedEntities: [],
      });
    }

    const parsed = JSON.parse(content) as { subject?: string; body?: string };
    const newSubject = parsed.subject || subject;
    const newBody = parsed.body || body;
    const combined = `${newSubject}\n${newBody}`;

    const roleCheck = validateRephrasedRole(combined, lockedRole);
    if (!roleCheck.valid) {
      return NextResponse.json({
        subject,
        body,
        provider: "template-fallback-role-guard",
        rejectedRoles: roleCheck.foundRoles,
        flaggedEntities: [],
      });
    }

    const flaggedEntities = checkNoInventedFacts(
      combined,
      allowedFacts ?? []
    );

    if (flaggedEntities.length > 0) {
      return NextResponse.json({
        subject,
        body,
        provider: "template-fallback-hallucination-guard",
        rejectedFlaggedEntities: flaggedEntities,
        flaggedEntities: [],
      });
    }

    return NextResponse.json({
      subject: newSubject,
      body: newBody,
      provider: `groq:${groqModel}`,
      flaggedEntities: [],
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to rephrase email" },
      { status: 500 }
    );
  }
}
