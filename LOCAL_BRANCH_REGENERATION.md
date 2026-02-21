# Local Branch Regeneration Notes

This branch intentionally applies a README-only view filter for frameworks that are **not free for commercial use**.

## Types of changes in this branch

1. Upstream data baseline:
- Includes the current upstream framework set, including newly added:
  - `MUI X Data Grid`
  - `React Data Grid`
  - `Tabulator`
- Keeps upstream additions/removals intact (for example, legacy removals such as `jsGrid`, `ng-table`, `UI Grid`).

2. Local README-only presentation filter:
- Applies a local view rule to hide frameworks not free for commercial use from the main README table.
- Does not delete their `grids/*.json` files.
- Does not remove pairwise `differences/*.md` files.

3. Generated outputs:
- `README.md`
- `public/data.json`
- `differences/*.md`

4. README commercial-free filter:
- Removes these framework columns from the main README comparison table:
  - `ag-Grid Enterprise`
  - `DataTables Editor`
  - `FancyGrid`
  - `Handsontable`
  - `jqxGrid`

## How to regenerate exactly

1. Regenerate base outputs:
```bash
npm run render
```

2. Re-apply README free-commercial-only filter:
```bash
node scripts/filter-readme-free-commercial.js
```

Convenience one-liner:
```bash
npm run render:free-commercial-readme
```

## Maintenance note

If licensing changes, update `excludedFrameworks` in `scripts/filter-readme-free-commercial.js`.
