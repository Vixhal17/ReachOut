import fs from "node:fs";
import path from "node:path";
import {
  findAndVerifyFounderEmails,
  initDnsConfig,
  type MxProvider,
} from "../src/lib/emailFinder";
import type { Startup } from "../src/lib/types";

const DATA_PATH = path.resolve(process.cwd(), "data/startups.json");

function parseLimitArg(): number | null {
  const arg = process.argv.find((a) => a.startsWith("--limit="));
  if (!arg) return null;
  const n = parseInt(arg.split("=")[1] ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function main() {
  initDnsConfig();
  const startedAt = Date.now();
  const enableSmtp = process.argv.includes("--smtp");
  const limit = parseLimitArg();

  const raw = fs.readFileSync(DATA_PATH, "utf-8");
  const allStartups = JSON.parse(raw) as Startup[];
  const startups = limit ? allStartups.slice(0, limit) : allStartups;

  console.log(
    `Running founder email discovery on ${startups.length} startups (SMTP probe: ${enableSmtp ? "ON" : "OFF (MX + public page only)"})...\n`
  );

  let totalFounders = 0;
  const domainMxStatus = new Map<string, "ok" | "no_mx" | "lookup_failed">();
  const domainProvider = new Map<string, MxProvider>();
  const domainHasGenericPublic = new Set<string>();
  const statusCounts = new Map<string, number>();

  for (const startup of startups) {
    for (const founder of startup.founders) {
      totalFounders++;
      const res = await findAndVerifyFounderEmails(
        founder.name,
        startup.domain,
        { enableSmtpProbe: enableSmtp }
      );

      domainMxStatus.set(startup.domain, res.mxStatus);
      domainProvider.set(startup.domain, res.mxProvider);
      if (res.candidates.some((c) => c.source === "public_page")) {
        domainHasGenericPublic.add(startup.domain);
      }

      for (const c of res.candidates) {
        statusCounts.set(c.status, (statusCounts.get(c.status) ?? 0) + 1);
      }

      const top = res.candidates[0];
      const mxDisplay =
        res.mxStatus === "ok"
          ? `${res.mxHosts[0]} (${res.mxProvider})`
          : res.mxStatus === "no_mx"
            ? "no MX"
            : "lookup failed";

      console.log(
        `[${startup.company}] ${founder.name} -> ${top?.address ?? "none"} (${top?.source ?? "-"}, ${top?.status ?? "-"}) | MX: ${mxDisplay}`
      );
    }
  }

  let domainsWithMx = 0;
  let domainsNoMx = 0;
  let domainsLookupFailed = 0;
  const providerCounts: Record<MxProvider, number> = {
    google: 0,
    microsoft: 0,
    zoho: 0,
    other: 0,
    none: 0,
  };

  for (const [domain, status] of domainMxStatus.entries()) {
    if (status === "ok") {
      domainsWithMx++;
      const prov = domainProvider.get(domain) ?? "other";
      providerCounts[prov]++;
    } else if (status === "no_mx") {
      domainsNoMx++;
      providerCounts.none++;
    } else {
      domainsLookupFailed++;
      providerCounts.none++;
    }
  }

  const runtimeSec = ((Date.now() - startedAt) / 1000).toFixed(2);

  console.log("\n--- Summary ---");
  console.log(`Runtime: ${runtimeSec}s`);
  console.log(`Startups checked: ${startups.length}`);
  console.log(`Founders processed: ${totalFounders}`);
  console.log(`Domains with MX: ${domainsWithMx}/${startups.length}`);
  console.log(
    `Domains per provider: google=${providerCounts.google}, microsoft=${providerCounts.microsoft}, zoho=${providerCounts.zoho}, other=${providerCounts.other}`
  );
  console.log(`Domains with no MX: ${domainsNoMx}`);
  console.log(`Domains with lookup failures: ${domainsLookupFailed}`);
  console.log(
    `Domains with a generic public email: ${domainHasGenericPublic.size}/${startups.length}`
  );
  console.log("Candidates per status:");
  for (const [status, count] of statusCounts.entries()) {
    console.log(`  - ${status}: ${count}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
