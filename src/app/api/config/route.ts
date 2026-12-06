import { NextResponse } from "next/server";

export async function GET() {
  const groqEnabled = Boolean(process.env.GROQ_API_KEY?.trim());
  const smtpConfigured = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );

  return NextResponse.json({
    groqEnabled,
    smtpConfigured,
  });
}
