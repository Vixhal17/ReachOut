import dnsCb from "node:dns";
import dns from "node:dns/promises";
import net from "node:net";
import type { EmailCandidate, EmailStatus } from "./types";

export type MxProvider = "google" | "microsoft" | "zoho" | "other" | "none";

export interface MxLookupResult {
  status: "ok" | "no_mx" | "lookup_failed";
  hosts: string[];
  provider: MxProvider;
  error?: string;
}

export interface DnsResolverDeps {
  resolveMx?: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;
  fetchFn?: typeof fetch;
}

let dnsInitialized = false;

/**
 * Configures Node DNS to use public resolvers (default 8.8.8.8, 1.1.1.1,
 * overridable via DNS_SERVERS) and ipv4first ordering.
 */
export function initDnsConfig(): void {
  if (dnsInitialized) return;
  const raw = process.env.DNS_SERVERS?.trim();
  const servers = raw
    ? raw.split(",").map((s) => s.trim()).filter(Boolean)
    : ["8.8.8.8", "1.1.1.1"];
  try {
    dnsCb.setServers(servers);
    dnsCb.setDefaultResultOrder("ipv4first");
  } catch {
    // Ignore if environment forbids changing DNS servers
  }
  dnsInitialized = true;
}

export function detectMxProvider(mxHosts: string[]): MxProvider {
  if (mxHosts.length === 0) return "none";
  const joined = mxHosts.join(" ").toLowerCase();
  if (
    joined.includes("google.com") ||
    joined.includes("googlemail.com") ||
    joined.includes("aspmx")
  ) {
    return "google";
  }
  if (
    joined.includes("outlook.com") ||
    joined.includes("mail.protection")
  ) {
    return "microsoft";
  }
  if (joined.includes("zoho")) {
    return "zoho";
  }
  return "other";
}

function parseDohMxAnswers(
  answers: Array<{ type?: number; data?: string }> | undefined
): string[] {
  if (!Array.isArray(answers)) return [];
  const parsed: Array<{ priority: number; exchange: string }> = [];
  for (const ans of answers) {
    if (ans.type !== 15 || typeof ans.data !== "string") continue;
    const parts = ans.data.trim().split(/\s+/);
    if (parts.length >= 2) {
      const priority = parseInt(parts[0], 10) || 0;
      const exchange = parts[1].replace(/\.$/, "").toLowerCase();
      if (exchange) parsed.push({ priority, exchange });
    }
  }
  return parsed.sort((a, b) => a.priority - b.priority).map((r) => r.exchange);
}

async function lookupMxViaDoh(
  url: string,
  fetchFn: typeof fetch
): Promise<{ status: "ok" | "no_mx" | "error"; hosts: string[] }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(url, {
      signal: controller.signal,
      headers: { accept: "application/dns-json" },
    });
    clearTimeout(timer);
    if (!res.ok) return { status: "error", hosts: [] };
    const json = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ type?: number; data?: string }>;
    };
    // Status 3 = NXDOMAIN, Status 0 with no Answer = definitive empty MX
    if (json.Status === 3) {
      return { status: "no_mx", hosts: [] };
    }
    if (json.Status === 0) {
      const hosts = parseDohMxAnswers(json.Answer);
      return { status: hosts.length > 0 ? "ok" : "no_mx", hosts };
    }
    return { status: "error", hosts: [] };
  } catch {
    return { status: "error", hosts: [] };
  }
}

/**
 * Resolves MX records using Node DNS (with 8.8.8.8/1.1.1.1 + ipv4first),
 * falling back to Google DoH and Cloudflare DoH on resolver errors.
 * Never treats a transient DNS error as "no MX".
 */
export async function lookupMx(
  domain: string,
  deps: DnsResolverDeps = {}
): Promise<MxLookupResult> {
  if (!deps.resolveMx) {
    initDnsConfig();
  }
  const resolveFn = deps.resolveMx ?? ((d: string) => dns.resolveMx(d));
  const fetchFn = deps.fetchFn ?? fetch;

  try {
    const records = await resolveFn(domain);
    const hosts = records
      .sort((a, b) => a.priority - b.priority)
      .map((r) => r.exchange.replace(/\.$/, "").toLowerCase())
      .filter(Boolean);

    if (hosts.length === 0) {
      return { status: "no_mx", hosts: [], provider: "none" };
    }
    return { status: "ok", hosts, provider: detectMxProvider(hosts) };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code ?? "";
    // Definitive NXDOMAIN / empty record
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "NXDOMAIN") {
      return { status: "no_mx", hosts: [], provider: "none" };
    }

    // Fallback to Google DoH, then Cloudflare DoH
    const googleUrl = `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`;
    const gRes = await lookupMxViaDoh(googleUrl, fetchFn);
    if (gRes.status === "ok") {
      return {
        status: "ok",
        hosts: gRes.hosts,
        provider: detectMxProvider(gRes.hosts),
      };
    }
    if (gRes.status === "no_mx") {
      return { status: "no_mx", hosts: [], provider: "none" };
    }

    const cfUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`;
    const cRes = await lookupMxViaDoh(cfUrl, fetchFn);
    if (cRes.status === "ok") {
      return {
        status: "ok",
        hosts: cRes.hosts,
        provider: detectMxProvider(cRes.hosts),
      };
    }
    if (cRes.status === "no_mx") {
      return { status: "no_mx", hosts: [], provider: "none" };
    }

    return {
      status: "lookup_failed",
      hosts: [],
      provider: "none",
      error: code || (err instanceof Error ? err.message : "DNS lookup failed"),
    };
  }
}

/**
 * Generates standard founder email pattern candidates from full name and domain.
 */
export function generateEmailPatterns(
  founderName: string,
  domain: string
): string[] {
  const parts = founderName
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return [];
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : "";

  const patterns = new Set<string>();
  patterns.add(`${first}@${domain}`);
  if (last) {
    patterns.add(`${first}.${last}@${domain}`);
    patterns.add(`${first[0]}${last}@${domain}`);
    patterns.add(`${first}_${last}@${domain}`);
  }
  return Array.from(patterns);
}

/**
 * Checks robots.txt for a domain to ensure we respect disallow rules before fetching public pages.
 */
async function isPathAllowedByRobots(
  domain: string,
  targetPath: string
): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://${domain}/robots.txt`, {
      signal: controller.signal,
      headers: { "User-Agent": "ReachoutResearchBot/1.0" },
    });
    clearTimeout(timer);
    if (!res.ok) return true;
    const text = await res.text();
    const lines = text.split(/\r?\n/);
    let inWildcard = false;
    for (const raw of lines) {
      const line = raw.trim();
      if (/^user-agent:\s*\*/i.test(line)) {
        inWildcard = true;
      } else if (/^user-agent:/i.test(line)) {
        inWildcard = false;
      } else if (inWildcard && /^disallow:\s*(.+)/i.test(line)) {
        const disallowed = line.replace(/^disallow:\s*/i, "").trim();
        if (
          disallowed === "/" ||
          (disallowed && targetPath.startsWith(disallowed))
        ) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * Looks for publicly listed emails on the company's homepage or /contact page,
 * respecting robots.txt.
 */
export async function findPublicEmailsOnDomain(
  domain: string
): Promise<string[]> {
  const paths = ["/", "/contact", "/about"];
  const found = new Set<string>();

  for (const p of paths) {
    const allowed = await isPathAllowedByRobots(domain, p);
    if (!allowed) continue;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`https://${domain}${p}`, {
        signal: controller.signal,
        headers: { "User-Agent": "ReachoutResearchBot/1.0" },
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const html = await res.text();
      const matches =
        html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
      for (const email of matches) {
        const lower = email.toLowerCase();
        if (
          lower.endsWith(`@${domain.toLowerCase()}`) &&
          !lower.includes("example") &&
          !lower.endsWith(".png") &&
          !lower.endsWith(".jpg")
        ) {
          found.add(lower);
        }
      }
    } catch {
      // Ignore timeouts or network errors on individual pages
    }
  }

  return Array.from(found);
}

/**
 * Polite SMTP RCPT TO probe (never sends mail, quits immediately).
 * Handles timeouts, greylisting (4xx), and 5xx rejections.
 */
export function smtpRcptProbe(
  mxHost: string,
  email: string,
  timeoutMs = 5000
): Promise<{ code: number | null; status: EmailStatus; reason: string }> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: mxHost, port: 25 });
    let buffer = "";
    let step = 0;
    let settled = false;

    const finish = (
      code: number | null,
      status: EmailStatus,
      reason: string
    ) => {
      if (settled) return;
      settled = true;
      try {
        socket.write("QUIT\r\n");
        socket.end();
      } catch {
        socket.destroy();
      }
      resolve({ code, status, reason });
    };

    const timer = setTimeout(() => {
      finish(
        null,
        "unverified (MX ok)",
        "SMTP probe timed out (port 25 may be blocked)"
      );
    }, timeoutMs);

    socket.on("error", (err) => {
      clearTimeout(timer);
      finish(null, "unverified (MX ok)", `SMTP connection error: ${err.message}`);
    });

    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split("\r\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line) continue;
        const code = parseInt(line.slice(0, 3), 10);
        if (line[3] === "-") continue;

        if (step === 0 && code >= 200 && code < 300) {
          step = 1;
          socket.write("HELO reachout.local\r\n");
        } else if (step === 1 && code >= 200 && code < 300) {
          step = 2;
          socket.write("MAIL FROM:<verify@reachout.local>\r\n");
        } else if (step === 2 && code >= 200 && code < 300) {
          step = 3;
          socket.write(`RCPT TO:<${email}>\r\n`);
        } else if (step === 3) {
          clearTimeout(timer);
          if (code >= 200 && code < 300) {
            finish(code, "valid", `SMTP accepted RCPT TO (${code})`);
          } else if (code >= 400 && code < 500) {
            finish(code, "risky", `Greylisted or temporary failure (${code})`);
          } else if (code >= 500) {
            finish(code, "invalid", `SMTP rejected mailbox (${code})`);
          } else {
            finish(code, "unverified (MX ok)", `Unexpected SMTP code (${code})`);
          }
        } else {
          clearTimeout(timer);
          finish(
            code,
            "unverified (MX ok)",
            `SMTP handshake stopped at step ${step} (${code})`
          );
        }
      }
    });
  });
}

/**
 * Full founder-email discovery & verification pipeline:
 * 1. Check public pages on domain (respecting robots.txt)
 * 2. Generate pattern candidates
 * 3. Lookup MX records (with 8.8.8.8/1.1.1.1 + DoH fallback)
 * 4. Optional SMTP RCPT TO probe + catch-all detection
 */
export async function findAndVerifyFounderEmails(
  founderName: string,
  domain: string,
  options: {
    enableSmtpProbe?: boolean;
    skipPublicFetch?: boolean;
    dnsDeps?: DnsResolverDeps;
  } = {}
): Promise<{
  mxHosts: string[];
  mxStatus: "ok" | "no_mx" | "lookup_failed";
  mxProvider: MxProvider;
  isCatchAll: boolean;
  smtp: "available" | "unavailable";
  candidates: EmailCandidate[];
}> {
  const publicEmails = options.skipPublicFetch
    ? []
    : await findPublicEmailsOnDomain(domain);
  const patternEmails = generateEmailPatterns(founderName, domain);
  const mx = await lookupMx(domain, options.dnsDeps);
  const mxHosts = mx.hosts;

  const defaultStatusForMx = (): EmailStatus => {
    if (mx.status === "ok") return "unverified (MX ok)";
    if (mx.status === "no_mx") return "invalid";
    return "unverified (DNS error)";
  };

  const candidates: EmailCandidate[] = [];
  const seen = new Set<string>();

  for (const addr of publicEmails) {
    seen.add(addr);
    candidates.push({
      address: addr,
      source: "public_page",
      confidence: "high",
      status: defaultStatusForMx(),
      reason:
        mx.status === "ok"
          ? `Found on public website; MX (${mxHosts[0]}) verified`
          : mx.status === "no_mx"
            ? "Found on public website; definitive no MX record"
            : `Found on public website; DNS lookup failed (${mx.error ?? "error"})`,
    });
  }

  for (const addr of patternEmails) {
    if (seen.has(addr)) continue;
    seen.add(addr);
    candidates.push({
      address: addr,
      source: "pattern",
      confidence: addr.startsWith(founderName.split(" ")[0].toLowerCase() + "@")
        ? "medium"
        : "low",
      status: defaultStatusForMx(),
      reason:
        mx.status === "ok"
          ? `Pattern candidate; MX (${mxHosts[0]}) verified`
          : mx.status === "no_mx"
            ? "Definitive no MX record for domain"
            : `DNS lookup failed (${mx.error ?? "error"})`,
    });
  }

  let isCatchAll = false;
  let smtp: "available" | "unavailable" = "unavailable";

  if (options.enableSmtpProbe && mx.status === "ok" && mxHosts.length > 0) {
    const catchAllProbe = await smtpRcptProbe(
      mxHosts[0],
      `zz-catchall-probe-98123@${domain}`
    );

    if (catchAllProbe.code !== null) {
      smtp = "available";
      if (catchAllProbe.status === "valid") {
        isCatchAll = true;
      }

      for (const c of candidates) {
        if (isCatchAll) {
          c.status = "catch-all";
          c.reason =
            "Domain accepts all RCPT TO addresses (catch-all); uncertain";
          continue;
        }
        const probe = await smtpRcptProbe(mxHosts[0], c.address);
        if (probe.code === null) {
          smtp = "unavailable";
          break;
        }
        c.status = probe.status;
        c.reason = probe.reason;
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }

  return {
    mxHosts,
    mxStatus: mx.status,
    mxProvider: mx.provider,
    isCatchAll,
    smtp,
    candidates,
  };
}
