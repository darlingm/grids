const fs = require("fs");

const readmePath = "README.md";

// Frameworks that are not free for commercial use and should be hidden
// from the top-level README comparison table.
const excludedFrameworks = new Set([
    "ag-Grid Enterprise",
    "DataTables Editor",
    "FancyGrid",
    "Handsontable",
    "jqxGrid"
]);

const lines = fs.readFileSync(readmePath, "utf8").split("\n");
const headerIndex = lines.findIndex((line) => line.startsWith("|**/**|"));

if (headerIndex === -1) {
    throw new Error("Could not find the README comparison table header.");
}

const headerParts = lines[headerIndex].split("|");
const keepIndexes = new Set([0, headerParts.length - 1]);

for (let i = 1; i < headerParts.length - 1; i++) {
    const name = headerParts[i].trim();
    if (!excludedFrameworks.has(name)) {
        keepIndexes.add(i);
    }
}

for (let i = headerIndex; i < lines.length; i++) {
    if (!lines[i].startsWith("|")) {
        break;
    }

    const parts = lines[i].split("|");
    const filtered = parts.filter((_, index) => keepIndexes.has(index));
    lines[i] = filtered.join("|");
}

fs.writeFileSync(readmePath, lines.join("\n"), "utf8");

