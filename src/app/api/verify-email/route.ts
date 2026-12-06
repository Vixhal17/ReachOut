import { NextResponse } from "next/server";
import { findAndVerifyFounderEmails } from "@/lib/emailFinder";

export async function POST(req: Request) {
  try {
    const { founderName, domain, enableSmtpProbe } = (await req.json()) as {
      founderName?: string;
      domain?: string;
      enableSmtpProbe?: boolean;
    };

    if (!founderName || !domain) {
      return NextResponse.json(
        { error: "founderName and domain are required." },
        { status: 400 }
      );
    }

    const result = await findAndVerifyFounderEmails(founderName, domain, {
      enableSmtpProbe: Boolean(enableSmtpProbe),
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Email verification failed.",
      },
      { status: 500 }
    );
  }
}
