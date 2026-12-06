import { describe, it, expect } from "vitest";
import { findAndVerifyFounderEmails } from "@/lib/emailFinder";

describe("emailFinder MX resolution & status mapping", () => {
  it("marks candidates as 'unverified (DNS error)' when resolver and DoH fail", async () => {
    const failingResolve = async () => {
      const err = new Error("connect ECONNREFUSED") as NodeJS.ErrnoException;
      err.code = "ECONNREFUSED";
      throw err;
    };
    const failingFetch = (async () => {
      throw new Error("DoH network error");
    }) as unknown as typeof fetch;

    const res = await findAndVerifyFounderEmails("Arun Vinayak", "exponent.energy", {
      skipPublicFetch: true,
      dnsDeps: { resolveMx: failingResolve, fetchFn: failingFetch },
    });

    expect(res.mxStatus).toBe("lookup_failed");
    expect(res.mxHosts).toEqual([]);
    expect(res.candidates.every((c) => c.status === "unverified (DNS error)")).toBe(
      true
    );
  });

  it("marks candidates as 'invalid' only on definitive NXDOMAIN / ENOTFOUND", async () => {
    const nxResolve = async () => {
      const err = new Error("queryMx ENOTFOUND") as NodeJS.ErrnoException;
      err.code = "ENOTFOUND";
      throw err;
    };

    const res = await findAndVerifyFounderEmails("Arun Vinayak", "nonexistent.invalid", {
      skipPublicFetch: true,
      dnsDeps: { resolveMx: nxResolve },
    });

    expect(res.mxStatus).toBe("no_mx");
    expect(res.mxHosts).toEqual([]);
    expect(res.candidates.every((c) => c.status === "invalid")).toBe(true);
  });

  it("marks candidates as 'unverified (MX ok)' and detects provider when MX records exist", async () => {
    const okResolve = async () => [
      { exchange: "aspmx.l.google.com.", priority: 1 },
      { exchange: "alt1.aspmx.l.google.com.", priority: 5 },
    ];

    const res = await findAndVerifyFounderEmails("Arun Vinayak", "exponent.energy", {
      skipPublicFetch: true,
      dnsDeps: { resolveMx: okResolve },
    });

    expect(res.mxStatus).toBe("ok");
    expect(res.mxProvider).toBe("google");
    expect(res.mxHosts[0]).toBe("aspmx.l.google.com");
    expect(res.candidates.every((c) => c.status === "unverified (MX ok)")).toBe(
      true
    );
  });
});
