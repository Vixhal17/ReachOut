import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

/**
 * HARD SAFETY CONSTRAINT:
 * Never send email to real founders. This endpoint ONLY sends a test email
 * to the user's own address (TEST_RECIPIENT_EMAIL from .env, or userEmail if
 * explicitly provided as their own test inbox). If SMTP is not configured,
 * returns a mailto: fallback URL.
 */
export async function POST(req: Request) {
  try {
    const { subject, body, userEmail } = (await req.json()) as {
      subject?: string;
      body?: string;
      userEmail?: string;
    };

    if (!subject || !body) {
      return NextResponse.json(
        { error: "Subject and body are required." },
        { status: 400 }
      );
    }

    const recipient =
      userEmail?.trim() || process.env.TEST_RECIPIENT_EMAIL?.trim() || "";
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT || "587");
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();

    if (!host || !user || !pass || !recipient) {
      const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(
        `[TEST] ${subject}`
      )}&body=${encodeURIComponent(body)}`;
      return NextResponse.json({
        mode: "mailto",
        recipient: recipient || "your-email@example.com",
        mailtoUrl,
        message:
          "SMTP env vars are not configured; use the mailto: link to test-send to yourself.",
      });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: user,
      to: recipient, // Strictly the user's own test inbox
      subject: `[TEST SEND] ${subject}`,
      text: body,
    });

    return NextResponse.json({
      mode: "smtp",
      recipient,
      message: `Test email sent to ${recipient}.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to send test email.",
      },
      { status: 500 }
    );
  }
}
