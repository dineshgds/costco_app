# Costco Receipt Explorer & Spending Dashboard (`costco_app`)

A privacy-first, local-first web application for importing exported Costco in-warehouse receipt JSON files, searching purchases by item or SKU, viewing digital receipts, and exploring spending dashboards.

All receipt parsing, storage (IndexedDB via Dexie.js), searching, and analytics run strictly inside your browser. There is no backend server and no cloud storage — multiple users can visit the same hosted site without seeing or affecting each other's data.

**Live App:** https://dineshgds.github.io/costco_app/

## Phase 1 (MVP) Features

- **Resilient Receipt Import (`FR-01`):** Drag-and-drop multi-file upload and paste import supporting raw arrays (`download_costco_receipts.js`), `receiptsWithCounts` GraphQL wrappers, and app backup files.
- **One-Tap Bookmarklet Sync (Android Chrome & Desktop):** Fetches all available receipt history (up to 10 years, stopping automatically after 2 empty years) from your logged-in `costco.com` tab, strips `membershipNumber` and `displayAccountNumber`, gzips, and opens Receipt Explorer in a new tab via `#import=` URL fragment (never sent to the server, immediately cleared after reading, leaving `costco.com` open).
- **Local Persistence & Deduplication (`FR-02`):** IndexedDB storage with barcode-based deduplication, backup JSON export, and confirmed clear-all.
- **Item Lookup (`FR-04`):** Debounced, case-insensitive multi-token and exact/partial item-number search with aggregate stats and matched-line highlighting.
- **Receipt List & Digital Viewer (`FR-05`, `FR-06`):** Multi-faceted global filters, sorting, pagination, responsive desktop table / mobile cards, Costco-style receipt detail modal with matched-line highlight, and plain-text copy.
- **Spending Dashboard (`FR-08`, `FR-09`, `FR-10`):** Integer-cent KPI cards, interactive Monthly (click-to-drill-down), Yearly, and Year-over-Year Recharts visualizations, and Top Items leaderboards (Spend vs. Frequency, Net vs. Shelf).

## Companion Browser Extension

For true one-click syncing (no bookmark editing) on **Chrome, Edge, Firefox Desktop, and Firefox for Android**, see [`extension/README.md`](./extension/README.md).

```bash
npm run zip:extension   # Package store-ready costco-explorer-extension.zip
```

## Local Development

```bash
npm install
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit tests
npm run build    # Type-check & build production bundle into ./dist
```

## Deployment

Pushes to `main` automatically run tests, build `./dist`, and deploy to GitHub Pages via [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml).

## Privacy

Real receipt exports contain personal data (such as membership numbers and masked card numbers). `sample/` and `costco-*.json` are listed in `.gitignore` and must **never** be committed to a public repository.
