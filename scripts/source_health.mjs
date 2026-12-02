#!/usr/bin/env node
/**
 * Rate-limited source website reachability check.
 * Does not scrape chapter images. Does not bypass access controls.
 * Writes reports/testing/health.json. When HEALTH_GITHUB_TOKEN and
 * HEALTH_REPO are set, opens or updates a broken-source issue.
 *
 * Cloudflare challenge pages are expected for sources that already declare
 * CLOUDFLARE_BYPASS_PROVIDING. Those are recorded as protected, not broken.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const inventoryPath = path.join(root, "reports", "sources", "inventory.json");
if (!fs.existsSync(inventoryPath)) {
  console.error("missing reports/sources/inventory.json — run npm run assemble first");
  process.exit(1);
}

const inventory = JSON.parse(fs.readFileSync(inventoryPath, "utf8"));
const delayMs = Number(process.env.HEALTH_DELAY_MS ?? 1500);
const timeoutMs = Number(process.env.HEALTH_TIMEOUT_MS ?? 12000);
const limit = Number(process.env.HEALTH_LIMIT ?? inventory.sources.length);
const HEALTH_UA =
  process.env.HEALTH_UA ??
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hostnameOf(value) {
  try {
    return new URL(value).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function sourceDeclaresCloudflare(extensionId) {
  const configPath = path.join(root, "src", extensionId, "pbconfig.ts");
  if (!fs.existsSync(configPath)) return false;
  const text = fs.readFileSync(configPath, "utf8");
  if (text.includes("CLOUDFLARE_BYPASS_PROVIDING")) return true;
  return /from ["']\.\.\/_themes\/(madara|mangastream|mangabox)\/config["']/.test(text);
}

async function probe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": HEALTH_UA,
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
    });
    const contentType = response.headers.get("content-type") ?? "";
    let errorClass = response.ok ? null : "http-" + response.status;
    if (contentType.includes("text/html") || contentType.includes("application/xhtml")) {
      const sample = await response.clone().text();
      if (
        /cdn-cgi\/challenge-platform|just a moment|cf-browser-verification|cf-mitigated/i.test(
          sample,
        )
      ) {
        errorClass = "cloudflare-challenge";
      }
    }
    const requestedHost = hostnameOf(url);
    const finalHost = hostnameOf(response.url);
    if (requestedHost && finalHost && requestedHost !== finalHost) {
      return {
        ok: false,
        status: response.status,
        errorClass: "host-changed",
        message: `redirected to ${response.url}`,
        finalUrl: response.url,
      };
    }
    return {
      ok: response.ok && errorClass === null,
      status: response.status,
      errorClass,
      finalUrl: response.url,
    };
  } catch (error) {
    const name = error?.name ?? "Error";
    const message = String(error?.message ?? error);
    let errorClass = "network-unavailable";
    if (name === "AbortError" || message.includes("abort")) errorClass = "timeout";
    if (
      message.includes("ENOTFOUND") ||
      message.includes("ENODATA") ||
      message.includes("EAI_AGAIN") ||
      message.includes("getaddrinfo") ||
      message.includes("Could not resolve") ||
      message.includes("could not be resolved")
    ) {
      errorClass = "dns-failure";
    }
    if (message.includes("CERT") || message.includes("SSL") || message.includes("TLS"))
      errorClass = "tls-error";
    return { ok: false, status: null, errorClass, message };
  } finally {
    clearTimeout(timer);
  }
}

function classify(source, result) {
  if (
    result.errorClass === "cloudflare-challenge" &&
    sourceDeclaresCloudflare(source.extensionId)
  ) {
    return {
      ...result,
      ok: true,
      errorClass: "cloudflare-protected",
      protected: true,
    };
  }
  return result;
}

const results = [];
const targets = inventory.sources.filter((source) => source.websiteUrl).slice(0, limit);

for (const source of targets) {
  const raw = await probe(source.websiteUrl);
  const result = classify(source, raw);
  results.push({
    extensionId: source.extensionId,
    websiteUrl: source.websiteUrl,
    ...result,
    testedAt: new Date().toISOString(),
  });
  const mark = result.ok ? (result.protected ? "protected" : "ok") : result.errorClass;
  console.log(`${source.extensionId}\t${mark}\t${source.websiteUrl}`);
  await sleep(delayMs);
}

const report = {
  generatedAt: new Date().toISOString(),
  tested: results.length,
  passed: results.filter((item) => item.ok).length,
  failed: results.filter((item) => !item.ok).length,
  protected: results.filter((item) => item.protected).length,
  results,
};

const outDir = path.join(root, "reports", "testing");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "health.json"), JSON.stringify(report, null, 2) + "\n");

const token = process.env.HEALTH_GITHUB_TOKEN;
const repo = process.env.HEALTH_REPO;
if (token && repo) {
  const failed = results.filter((item) => !item.ok);
  for (const item of failed) {
    const title = `broken-source: ${item.extensionId}`;
    const body = [
      `Source \`${item.extensionId}\` failed a permitted reachability check.`,
      "",
      `- URL: ${item.websiteUrl}`,
      `- Error class: ${item.errorClass}`,
      `- Status: ${item.status ?? "n/a"}`,
      item.finalUrl ? `- Final URL: ${item.finalUrl}` : "",
      `- Tested at: ${item.testedAt}`,
      "",
      "This issue is opened by the source-health workflow. Do not silently drop the source from the registry.",
    ]
      .filter(Boolean)
      .join("\n");
    const search = await fetch(
      `https://api.github.com/search/issues?q=repo:${repo}+state:open+${encodeURIComponent(title)}`,
      {
        headers: {
          authorization: `Bearer ${token}`,
          "user-agent": "paperback-extensions-health-check/0.9",
        },
      },
    );
    const found = await search.json();
    if (found.total_count > 0) continue;
    await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "user-agent": "paperback-extensions-health-check/0.9",
        "content-type": "application/json",
      },
      body: JSON.stringify({ title, body, labels: ["broken-source"] }),
    });
  }
}

if (report.failed && process.env.HEALTH_FAIL_ON_ERROR === "1") {
  process.exit(1);
}
console.log(
  `health check complete: ${report.passed} passed, ${report.failed} failed, ${report.protected} cloudflare-protected`,
);
