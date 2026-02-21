#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = process.cwd();
const GRIDS_DIR = path.join(ROOT, "grids");
const OUT_DIR = path.join(ROOT, "ignoredLocalDocs");
const OUT_JSON = path.join(OUT_DIR, "link-validation-report.json");
const OUT_MD = path.join(OUT_DIR, "link-validation-report.md");

const urlPattern = /^(https?:\/\/|ftp:\/\/)/i;

function flatten(value, currentPath, out) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${currentPath}[${index}]`, out));
    return;
  }

  if (value && typeof value === "object") {
    Object.keys(value).forEach((key) => {
      const nextPath = currentPath ? `${currentPath}.${key}` : key;
      flatten(value[key], nextPath, out);
    });
    return;
  }

  if (typeof value === "string" && urlPattern.test(value)) {
    out.push({ path: currentPath, url: value });
  }
}

function isImagePath(pathValue) {
  return pathValue.endsWith(".logo");
}

function checkUrl(url) {
  const out = spawnSync(
    "curl",
    ["-L", "-o", "/dev/null", "-sS", "--max-time", "20", "-w", "%{http_code}\t%{url_effective}\t%{content_type}", url],
    { encoding: "utf8" }
  );

  if (out.status !== 0) {
    return {
      ok: false,
      status: null,
      finalUrl: null,
      contentType: "",
      method: "GET",
      error: (out.stderr || "").trim() || `curl exited with code ${out.status}`,
    };
  }

  const trimmed = (out.stdout || "").trim();
  const [statusText, finalUrl, contentType] = trimmed.split("\t");
  const status = Number(statusText);
  const ok = (status >= 200 && status < 400) || status === 401 || status === 403;

  return {
    ok,
    status: Number.isNaN(status) ? null : status,
    finalUrl: finalUrl || null,
    contentType: contentType || "",
    method: "GET",
    error: null,
  };
}

function run() {
  if (!fs.existsSync(GRIDS_DIR)) {
    throw new Error("Expected grids directory to exist.");
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const files = fs
    .readdirSync(GRIDS_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort();

  const records = [];
  for (const file of files) {
    const obj = JSON.parse(fs.readFileSync(path.join(GRIDS_DIR, file), "utf8"));
    const urls = [];
    flatten(obj, "", urls);
    urls.forEach((entry) => records.push({ grid: file, ...entry }));
  }

  const unique = [...new Set(records.map((r) => r.url))];
  const cache = new Map();

  let done = 0;
  for (const url of unique) {
    const result = checkUrl(url);
    cache.set(url, result);
    done += 1;
    if (done % 25 === 0 || done === unique.length) {
      console.log(`Checked ${done}/${unique.length} URLs`);
    }
  }

  const detailed = records.map((record) => {
    const result = cache.get(record.url);
    const isImage = isImagePath(record.path);
    return {
      ...record,
      isImage,
      ok: result.ok,
      status: result.status,
      method: result.method,
      finalUrl: result.finalUrl,
      contentType: result.contentType,
      error: result.error,
    };
  });

  const broken = detailed.filter((row) => !row.ok);
  const images = detailed.filter((row) => row.isImage);
  const brokenImages = images.filter((row) => !row.ok);

  const summary = {
    generatedAt: new Date().toISOString(),
    totalRefs: detailed.length,
    uniqueUrls: unique.length,
    brokenRefs: broken.length,
    imageRefs: images.length,
    brokenImageRefs: brokenImages.length,
  };

  fs.writeFileSync(
    OUT_JSON,
    JSON.stringify(
      {
        summary,
        broken,
        brokenImages,
        detailed,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const lines = [];
  lines.push("# Link Validation Report");
  lines.push("");
  lines.push(`Generated on ${summary.generatedAt}`);
  lines.push("");
  lines.push(`- Total URL references: ${summary.totalRefs}`);
  lines.push(`- Unique URLs: ${summary.uniqueUrls}`);
  lines.push(`- Broken URL references: ${summary.brokenRefs}`);
  lines.push(`- Image URL references: ${summary.imageRefs}`);
  lines.push(`- Broken image references: ${summary.brokenImageRefs}`);
  lines.push("");
  lines.push("## Broken References");
  lines.push("");
  lines.push("| Grid | Field Path | URL | Status | Error |");
  lines.push("|---|---|---|---|---|");
  broken.forEach((row) => {
    const safeUrl = row.url.replace(/\|/g, "\\|");
    const safePath = row.path.replace(/\|/g, "\\|");
    const safeError = (row.error || "").replace(/\|/g, "\\|");
    lines.push(`| ${row.grid} | \`${safePath}\` | ${safeUrl} | ${row.status || ""} | ${safeError} |`);
  });

  lines.push("");
  lines.push("## Broken Image References");
  lines.push("");
  lines.push("| Grid | Field Path | URL | Status | Error |");
  lines.push("|---|---|---|---|---|");
  brokenImages.forEach((row) => {
    const safeUrl = row.url.replace(/\|/g, "\\|");
    const safePath = row.path.replace(/\|/g, "\\|");
    const safeError = (row.error || "").replace(/\|/g, "\\|");
    lines.push(`| ${row.grid} | \`${safePath}\` | ${safeUrl} | ${row.status || ""} | ${safeError} |`);
  });

  fs.writeFileSync(OUT_MD, lines.join("\n") + "\n", "utf8");
  console.log(`Wrote ${OUT_JSON}`);
  console.log(`Wrote ${OUT_MD}`);
}

try {
  run();
} catch (error) {
  console.error(error);
  process.exit(1);
}
