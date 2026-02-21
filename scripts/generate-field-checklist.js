#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const GRIDS_DIR = path.join(ROOT, "grids");
const OUT_DIR = path.join(ROOT, "ignoredLocalDocs");
const OUT_MD = path.join(OUT_DIR, "field-verification-checklist.md");
const OUT_JSON = path.join(OUT_DIR, "field-verification-checklist.json");

const urlPattern = /^(https?:\/\/|ftp:\/\/)/i;

function flatten(value, currentPath, out) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      out.push({ path: currentPath, value: "[]", type: "array-empty" });
      return;
    }

    value.forEach((item, index) => {
      flatten(item, `${currentPath}[${index}]`, out);
    });
    return;
  }

  if (value && typeof value === "object") {
    Object.keys(value).forEach((key) => {
      const nextPath = currentPath ? `${currentPath}.${key}` : key;
      flatten(value[key], nextPath, out);
    });
    return;
  }

  const type = value === null ? "null" : typeof value;
  out.push({ path: currentPath, value, type });
}

function formatValue(value) {
  if (value === null) return "null";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function classify(row) {
  if (row.type === "string" && urlPattern.test(row.value)) {
    const isImageField = row.path.endsWith(".logo");
    return isImageField ? "url-image" : "url-source";
  }

  if (row.type === "boolean") return "boolean";
  if (row.type === "null") return "null";
  if (row.type === "string") return "string";
  return row.type;
}

function main() {
  if (!fs.existsSync(GRIDS_DIR)) {
    throw new Error("Expected grids directory to exist.");
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const files = fs
    .readdirSync(GRIDS_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort();

  const entries = [];

  files.forEach((file) => {
    const fullPath = path.join(GRIDS_DIR, file);
    const data = JSON.parse(fs.readFileSync(fullPath, "utf8"));
    const rows = [];
    flatten(data, "", rows);

    rows.forEach((row) => {
      entries.push({
        grid: file,
        path: row.path,
        type: row.type,
        value: row.value,
        classification: classify(row),
        status: "pending",
        notes: "",
      });
    });
  });

  fs.writeFileSync(OUT_JSON, JSON.stringify(entries, null, 2) + "\n", "utf8");

  const lines = [];
  lines.push("# Field Verification Checklist");
  lines.push("");
  lines.push(`Generated on ${new Date().toISOString()}.`);
  lines.push("");
  lines.push("| Grid | Field Path | Type | Classification | Current Value | Status | Notes |");
  lines.push("|---|---|---|---|---|---|---|");

  entries.forEach((entry) => {
    const value = formatValue(entry.value).replace(/\|/g, "\\|");
    const pathValue = entry.path.replace(/\|/g, "\\|");
    lines.push(
      `| ${entry.grid} | \`${pathValue}\` | ${entry.type} | ${entry.classification} | ${value} | ${entry.status} | ${entry.notes} |`
    );
  });

  fs.writeFileSync(OUT_MD, lines.join("\n") + "\n", "utf8");

  console.log(`Wrote ${OUT_MD}`);
  console.log(`Wrote ${OUT_JSON}`);
  console.log(`Total entries: ${entries.length}`);
}

main();
