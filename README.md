# Claritate: a dashboard from any CSV or Excel file

![Claritate — upload a CSV, get the dashboard](docs/og-preview.jpg)

**Status: live** at [claritate.vercel.app](https://claritate.vercel.app). Originally built on Val Town; migrated in full to Vercel when Val Town shut down (`README-VERCEL.md` has the migration history, including the real bugs hit along the way and how they were fixed).

You upload a sales CSV **or an Excel file** (`.xlsx`/`.xlsm`/`.xls`) and the app **reads** it, **detects its columns**, **cleans** it, and shows you **6 dashboards** with figures, charts, and tables. You can also ask **questions in Romanian** about the data. **Answers are produced by code, not by AI:** a rule-based planner interprets the question, and the code calculates every figure and writes the answer. No AI model and no API key are used. An optional AI mode is prepared in the code for the future (see below), but it is not active.

> **Portfolio demo project** — scoped, built, and tested like a live product delivered to a real client. The "Testing and quality" and "How it was built" sections below show the process behind it, for anyone who wants to see how it came together.

---

## How to use it

1. Open the link and **drag a CSV or Excel file** onto the page, or click one of the **5 non-conforming examples** — or **"Încearcă o comparație: 2025 → 2026"** to see the two-file comparison without your own files.
2. See immediately **what the app understood** from the file (each column's detected role, which you can correct) and **what it cleaned** (the rows removed and why).
3. Go through the **6 tabs**, pick a **currency** (RON / EUR), and ask questions.
4. **Copy the link** to send the dashboard to someone (every uploaded file gets its own address, `/d/…`).

## The 6 dashboards

| # | Dashboard | What it shows |
|---|---|---|
| 1 | **General summary** | order count, total value, **mean and median**, the largest order, orders by status |
| 2 | **Delivered revenue** | only **Delivered**-status orders, the month-by-month trend, top products |
| 3 | **Lost revenue** | **Returns + Cancellations**, the split between them, the customers with the biggest losses |
| 4 | **Best / worst month** | based on delivered revenue; months with orders but **0 deliveries** are counted as 0; the last month is flagged as "**incomplete month**" if the data cuts off before month's end |
| 5 | **Top customers and products** | ranked by delivered revenue, with each one's **share** of the total, and a warning for duplicate IDs |
| 6 | **Order health** | delivery, return, and cancellation rates, plus the money tied up **"In progress"** |

The app uses "**delivered revenue / lost revenue**", not "profit / loss": the files carry no cost data, so profit can't be calculated correctly. If a column is missing (e.g. **status**), the dashboard says explicitly what's missing instead of inventing it.

## Messy data: what it finds and what it does

A real example, `vanzari_2026.csv`: **145 rows** under the header → **129 valid orders**.

| Problem in the file | What the app does |
|---|---|
| 3 lines of text before the table | finds the **real header row** on its own (line 5) |
| completely empty rows | removes them (**3**) |
| `PARTIAL TOTAL` / `GRAND TOTAL` rows mixed in | removes them (**7**), otherwise they'd double the sums |
| the same order twice | keeps one (**6** exact duplicates) |
| the same ID with **different content** (e.g. `CMD-400003`) | **keeps both** and warns, since there's no way to know which is correct; the rows are shown exactly as in the file, with the differing columns highlighted and a hint, and you can drop one (only in your browser, everything recalculates) |
| amounts as text: `"1.841,86"`, `1,841.86`, `RON 2.500` | reads both **Romanian and English number formats** |
| "Delta Foods SA", "DELTA FOODS SA", "delta foods sa " | **merges** them into a single customer |
| `Livrata`, `LIVRATA`, `livrata`, ` Livrata` | normalizes to **4 statuses**: Delivered, In progress, Return, Cancelled |
| columns in a different order, `;` or tab separator | detects **each column's role** from its name **and** its content |
| RON and EUR mixed together | calculates **separately per currency**, with **no conversion** and no invented exchange rate |
| an `.xlsx`/`.xls` file, even renamed without the right extension | detected by **file signature**, not just extension; the first sheet with data is converted to CSV before anything else runs |
| a "TOTAL" row whose label isn't in the first column (common once columns get reordered) | checked across **every id/category column**, not just the first cell — a real gap this fixed, caught while testing reordered files |

The full cleaning report is visible on the page ("**What I cleaned**" → "See the removed rows").

## Light and dark theme

A moon / sun button in the top bar switches themes. It follows the device setting until you pick one, remembers the choice, and the PDF report always prints on white.

## Pivot table and a ready-to-send report

- **Pivot table** (7th tab): pick what goes on rows (client, product, agent, city, month, status…), on columns, and what is added up (delivered value, value across all statuses, number of orders, delivered quantity). Defaults to **Client × Month, delivered value**, with row, column and grand totals — the Excel pivot most people build on a sales export, with no formulas. Downloadable as CSV.
- **Report** ("Raport PDF" button): key figures and the monthly chart, top clients and products, the pivot configured on screen, lost revenue and what was cleaned — for the whole file or a single month. Saved as PDF with the browser's print dialog (A4 print stylesheet; no PDF library, no server).

## Comparing two files

Upload a second file ("Compară cu alt fișier") — two periods (2025 vs 2026) or two branches — and get them side by side:

- **Columns are matched like a SQL join**: first by name ("Nume client" = "Client"), then by shared values (if the same client names show up in both columns, it's the same column). Columns present in only one file are listed and left out.
- **A full outer join on every shared column** (client, product, agent…): file 1, file 2, difference, %, and a tag — **new**, **gone**, **up**, **down**.
- Key figures side by side, months aligned (same calendar month, or January with January across years), and **questions about the comparison**: "how much did Hermes grow", "which clients are new", "which agent dropped the most", "return rate".

## How questions are answered: code, not AI

```
question in Romanian
   → rulePlan (code) turns it into a plan: which metric, which column, which filters, which grouping
   → the code VALIDATES the plan (columns exist, operations allowed)
   → the code CALCULATES and writes the answer itself (title + bullet points)
```

- **No AI model, no API key.** Every answer on the live site comes from code. The page says so, and under every answer it shows the exact plan and "plan chosen by: fixed rules, no AI".
- **What the rules understand:** partial names matched against the file ("Ionescu" → Ionescu Mihai, "Cluj" → Cluj-Napoca), column synonyms (agent, city, client, product), months and periods (quarter, semester, "last 3 months", "between February and April", "March vs February" with the difference), numeric filters ("over 1000 lei"), distinct counts ("how many clients"), rates ("return rate"), the largest/smallest order.
- **Refuse rather than guess:** if the question mentions a name, city, month or column that isn't in the file, the answer says what wasn't found instead of returning the company total.
- **Cancelled and returned orders:** sums and rankings use delivered orders by default (like the "delivered revenue" dashboards), and the cancelled / returned / in-progress amounts are listed separately in the same answer.
- **The orders behind every answer:** "See the N orders used" opens them with the **uploaded file's own columns** and values exactly as in the file; all of them can be downloaded as CSV.

### AI mode — considered for the future

The code is ready for an optional AI planner that would choose **only the plan** (what to calculate), never the figures: `plannerPrompt`, `validatePlan` and the `guardPlan` safety net already exist in `backend/core/ask.ts`, and the original Val Town version ran this way with a free model. It would help with free-form phrasings the rules don't cover. It isn't enabled because it needs a paid API key (well under one cent per question with a small model), a rate limit, and a notice that the model would see column names and category values (client/product names) — never the numbers. If added, the rules stay as the fallback. How to wire it in: `README-VERCEL.md`.

## Testing and quality

- **10 automated tests** (`deno task test`, original Val Town version): figures from 2 files cross-checked **to the cent** against independent reports built with the `data` plugin (in `docs/`), a **synthetic non-conforming CSV** (`;` separator, English numbers, no status column, reordered columns), invalid files, a "bad" plan from the model that must be rejected, real malformed plans seen live, and a CSV that **isn't sales data at all** (school grades). Five more since 6 Dec 2026: a formula in an uploaded cell stays text in every downloaded CSV, the upload limit (both from a security review), a person's own column roles, the filters, and the indicator / top / order choice (15 in all).
- **Template-independence tests** (`scripts/validate-shapes.ts`): CSVs with columns in a different order, different (including English) names, and fewer/more columns than the demo files — including files missing a status, currency, or category column entirely. All detected and cleaned correctly.
- **Real Excel test** (`scripts/validate-xlsx.ts`, `validate-upload-xlsx.ts`): an actual `.xlsx` file (not a renamed CSV) with two sheets — the app picks the sheet that has data, not just the first one — native Excel date and number cells, a blank row, a duplicate, and a total row whose label sits in the **last** column instead of the first. That last case caught a real bug (see the cleaning table above), fixed and re-verified.
- **Vercel runtime verification** (`scripts/smoke-test-node-handler.ts`): spins up a real `http.createServer` to simulate exactly how Vercel invokes the deployed function (raw Node `req`/`res`, not a Fetch `Request`) — this is what caught a real Edge→Node regression during the migration.
- **Verified live, in the browser, on the production deployment**: real CSV and Excel uploads, all 6 dashboards, a question, and a shared `/d/:id` link opened in a fresh tab to simulate an anonymous visitor — all correct.
- **Impeccable accessibility audit** (desktop 1280px and mobile 375px, original Val Town version): initial score 15/20. Fixed: tap targets under **44px**, **contrast** below AA, a long filename wrapping badly on mobile, and **heading order** (h1 → h2). After the fixes: no horizontal scroll, no low-contrast text, no undersized tap targets (except the chart bars on mobile, which have a table alternative).

## How it was built

| Plugin | Marketplace | What it concretely did |
|---|---|---|
| **`valtown`** | `claude-plugins-official` | checked Val Town imports against current docs (`std/sqlite`, `std/openai`, `std/utils`), created the val `AlexandraM/claritate`, uploaded the files, set the short link `claritate.val.run`, and read the logs for the live tests — this was the original Val Town deploy, before the Vercel migration below |
| **`data`** | `knowledge-work-plugins` | `/data:explore-data` on `vanzari_2026.csv` and `/data:validate-data` on `vanzari_enterprise_b2b_2026.csv`: the catalog of non-conformities and the **reference figures** the tests check against (`docs/`) |
| **`impeccable`** | `impeccable` | the design/accessibility audit above and the fixes in `frontend/` |

**Other tools (not plugins):** Claude (Cowork) wrote the code. A **designer agent** used as a reference (`materiale-referinta/design-system.md`, the "Corporate Trust" style) set the visual direction, adapted in `DESIGN.md`. The **dataviz** skill validated the chart palette (including for color blindness).
**Not used:** `/data:create-viz` (the charts are SVG written directly in code) and `typescript-lsp` (type checking was done with `deno check`).

**Val Town → Vercel migration, and the Excel addition:** both done directly in Claude (Cowork), not through a plugin. `backend/core/*` (column detection, cleaning, the 6 dashboards, the question planner) didn't need to change at all for the migration — it never depended on Val Town. What changed: a new `api/[...route].ts` **Node.js** function (not Edge — a platform-level 404 on multi-segment `/api/...` routes forced that switch, cause never fully identified despite extensive elimination, worked around by moving the dashboard id from the path into a query string) replacing `main.ts`, Upstash Redis (`vercelKvStore()` in `backend/db.ts`) replacing SQLite, and `public/` for static files. Excel support (`.xlsx`/`.xlsm`/`.xls`, detected by file signature, converted to CSV before entering the unchanged pipeline) was added afterward, using the SheetJS CDN build instead of the npm package, which carries two unpatched high-severity CVEs relevant to an app that parses public uploads. Full breakdown, every bug hit, and how each was fixed are in `README-VERCEL.md`.

## Project structure

```
api/[...route].ts         Node.js serverless function entry point — the active deployment
api/_examples.generated.ts the 5 demo CSVs, embedded — regenerate with `npx tsx scripts/generate-examples.ts`
backend/app.ts            routes (upload, dashboard, questions) + Excel detection/conversion before analyze()
backend/db.ts             storage: vercelKvStore() (active, Upstash Redis), sqliteStore()/memoryStore() (unused/local)
backend/core/csv.ts       CSV reading (quotes, separator, BOM)
backend/core/normalize.ts numbers, dates, statuses, currencies
backend/core/detect.ts    header and each column's role
backend/core/clean.ts     cleaning + the report
backend/core/aggregate.ts the 6 dashboards
backend/core/ask.ts       question → plan (rules) → validation → calculation → answer + the orders used
backend/core/pivot.ts     pivot table: rows × columns × measure, totals, CSV
backend/core/compare.ts   two files: column matching, full outer join per shared column, questions on both
public/                   static files Vercel serves directly: index.html, frontend/, examples/, og.jpg
vercel.json               rewrites /d/:id and /c/:a/:b → /index.html so shared dashboard and comparison links work
scripts/smoke-test.ts              the ported backend runs under real Node + npm hono
scripts/smoke-test-node-handler.ts simulates the exact Vercel invocation (http.createServer + getRequestListener)
scripts/validate-shapes.ts         CSVs with reordered/renamed/missing/extra columns — no fixed template
scripts/validate-xlsx.ts           a real multi-sheet .xlsx, native Excel dates/numbers, caught the total-row bug
scripts/validate-upload-xlsx.ts    /api/upload with a real .xlsx over HTTP, including a mislabeled file
tests/core_test.ts        the 10 original tests (figures, not the Vercel plumbing)
legacy/                   the original Val Town version (frontend/, examples/, main.ts, dev.ts) — history only; public/ is the live copy
PLAN.md · CLAUDE.md · DESIGN.md · docs/ · README-VERCEL.md
materiale-referinta/      the original brief, the plugin list, the reference design system, and the original demo datasets

deno.json                 `deno task test` (the 10 original tests)
```

**Running locally (Vercel version):** no dev server wired up yet — `npm install` then `npx tsx scripts/smoke-test.ts` exercises the ported backend directly (upload, dashboard, ask, 404, 400); the `validate-*.ts` scripts exercise the template-agnostic parsing and Excel support the same way. A real local server would be `vercel dev` (Vercel CLI, after `vercel link`).
**Tests:** `deno task test` runs the original 10 tests against `backend/core/*`, plus 7 added in December 2026 (downloaded CSVs, the upload limit, personal column roles, filters, the display choices, a row dropped from a duplicate ID, and the refusal of "who grew / fell the most" on a single file): 17 in all. They were re-run on 15 Nov 2026 (under Node, with a small `Deno.test` shim, since Deno isn't installed on the dev machine): **10/10 pass**. That re-run caught a real regression — the earlier total-row fix had replaced, instead of extended, the "row starts with TOTAL" check — now fixed. Since 25 Nov 2026 they also run in CI on every push (`.github/workflows/tests.yml`: `npm install`, then `deno test`).

## Next steps (deliberately out of scope for now)

- **Lookups across different kinds of files** (VLOOKUP-style), e.g. a cost list joined to the orders to get profit — with a report of unmatched keys and duplicate keys, the two ways a join silently gets totals wrong.
- **Private data**: today anyone with a dashboard link can open it; real business use would need accounts, expiring links, or browser-only analysis.
- **Optional AI planner** (see above).

## Known limits

- Files up to **5 MB** / **50,000** rows, CSV or Excel; at most 30 uploads an hour from one visitor and 1,000 a day in total, so nobody can fill the free storage.
- A downloaded CSV can't run formulas in Excel: text that starts like a formula (`=`, `+`, `-`, `@`) gets an apostrophe in front, so a file someone uploads can't plant one in a shared dashboard's download.
- Excel files: only the **sheet with the most data** is read (a cover or summary sheet placed first is skipped automatically); other sheets are ignored.
- Currencies are **not converted**: each keeps its own figures.
- Anyone with a dashboard's link can view it (there's no login), so the page explicitly says **not to upload confidential data**. Nobody can change a shared dashboard through its link: after the upload, nothing is saved on the server again. Everyone can **tailor it for themselves**, in their own browser only: correct a column's role, hide columns, cards and whole dashboards, **filter** by period, status, client, product or any other category (dashboards, pivot, report and questions all recalculate on the rows left; filters aren't kept after a reload), choose **what is counted** (delivered value, value on every status, number of orders or delivered quantity), **top 5 / 10 / 20** and **largest or smallest first**, and switch each chart between **bars, line (monthly series) and a table**. Those choices travel with each request so the server can calculate on them, and are never stored there (`backend/core/view.ts`, `scripts/validate-view.ts`). Someone else opening the same link sees the dashboard as detected.
- Answers come from a **rule-based planner** (code, no AI): it understands the phrasings it was written for (about 80 questions tried by hand during development, on realistic spreadsheets and the demo files, answers checked against figures calculated separately; the automated suite covers the core with 17 tests) and refuses clearly when it doesn't understand, but free-form questions outside those patterns get a refusal rather than an answer. A review in December 2026, by an AI agent playing a sales analyst, found one question answered wrongly with confidence: "which client fell the most?" on a single file got the top client. It now gets a refusal that explains two periods are needed (month vs month, or "Compare with another file").
- Upstash Redis entries expire after **90 days** — an uploaded/shared dashboard older than that will 404. The 5 built-in examples are unaffected (they're static files, not stored in Redis).
