// Ce vrea să vadă fiecare om (decizia din 7.12.2026): după upload, pe server nu se mai schimbă nimic.
// Personalizările stau în browserul fiecăruia și vin odată cu fiecare cerere, ca serverul să calculeze
// pe ele; nu se salvează. Aici: citirea lor verificată, câmp cu câmp, și aplicarea lor pe analiză.
// Orice altceva primit e ignorat.

import { analyze, type Analysis } from "./analyze.js";
import type { CleanRecord } from "./clean.js";
import { textKey } from "./normalize.js";
import { buildDashboards, DEFAULT_DASH, MEASURE_IDS, type DashOptions, type Measure } from "./aggregate.js";
import { ROLE_LABELS, type Role } from "./detect.js";

/** Filtrele: perioadă (luni AAAA-LL, inclusiv capetele), status și câte o valoare pe coloane de categorie. */
export interface Filters { from: string | null; to: string | null; status: string | null; cats: Record<string, string> }

export interface ViewOptions {
  /** rolurile corectate de om (indexul coloanei → rol), peste cele detectate */
  roles: Record<string, Role>;
  /** coloanele ascunse de om (indexuri). O coloană de categorie ascunsă nu mai intră nicăieri;
   *  una folosită în calcule (dată, sumă, monedă, status…) rămâne în calcule și e doar ascunsă din tabele. */
  hide: number[];
  /** ce rânduri intră în calcul; nu se salvează nici în browser (la redeschidere pornești de la tot fișierul) */
  filters: Filters;
  /** indicatorul (ce se adună), câte rânduri au clasamentele (5/10/20) și ordinea lor */
  dash: DashOptions;
  /** liniile scoase de om din calcul. Contează doar rândurile unui ID duplicat cu conținut diferit,
   *  și niciodată toate rândurile aceluiași ID (măcar unul rămâne). Ținute în browserul lui, pe fișier. */
  exclude: number[];
}

export const NO_FILTERS: Filters = { from: null, to: null, status: null, cats: {} };
export const DEFAULT_VIEW: ViewOptions = { roles: {}, hide: [], filters: NO_FILTERS, dash: DEFAULT_DASH, exclude: [] };
const MAX_EXCLUDE = 500;
const TOPS = [5, 10, 20];

/** Ce primește pagina ca să-și facă filtrele, și ce s-a aplicat. */
export interface ViewInfo {
  filters: Filters;                 // filtrele aplicate (cele nevalide pentru acest fișier, scoase)
  dash: DashOptions;                // indicatorul, topul și ordinea folosite
  active: boolean;
  orders: number; total: number;    // câte comenzi au rămas după filtre, din câte
  noDate: number;                   // comenzi fără dată, lăsate pe dinafară de filtrul de perioadă
  excluded: number[];               // liniile scoase de om care chiar s-au aplicat (vezi ViewOptions.exclude)
  options: {
    months: string[];
    statuses: string[];
    columns: { name: string; values: string[]; more: number }[];   // more = câte valori n-au mai încăput în listă
  };
}

const MAX_COLUMNS = 300;
const MAX_VALUES = 300;     // valori pe coloană în lista de filtre (cele mai frecvente)
const MAX_TEXT = 500;       // o valoare (sau un status, un nume de coloană) mai lungă nu se oferă și nu se primește ca filtru
const MONTH_RE = /^\d{4}-\d{2}$/;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** Opțiunile venite din pagină, verificate. Ce nu e valid se ignoră, nu dă eroare. */
export function parseView(raw: unknown): ViewOptions {
  const v = isObj(raw) ? raw : {};
  const roles: Record<string, Role> = {};
  if (isObj(v.roles)) {
    for (const [k, r] of Object.entries(v.roles).slice(0, MAX_COLUMNS)) {
      if (/^\d{1,3}$/.test(k) && typeof r === "string" && r in ROLE_LABELS) roles[k] = r as Role;
    }
  }
  const hide = Array.isArray(v.hide)
    ? [...new Set(v.hide.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < 1000))].slice(0, MAX_COLUMNS)
    : [];
  const measure = typeof v.measure === "string" && (MEASURE_IDS as string[]).includes(v.measure) ? v.measure as Measure : DEFAULT_DASH.measure;
  const top = typeof v.top === "number" && TOPS.includes(v.top) ? v.top : DEFAULT_DASH.top;
  const order = v.order === "asc" ? "asc" : "desc";
  const exclude = Array.isArray(v.exclude)
    ? [...new Set(v.exclude.filter((n): n is number => Number.isInteger(n) && n > 0 && n <= 10_000_000))].slice(0, MAX_EXCLUDE)
    : [];
  return { roles, hide, filters: parseFilters(v.filters), dash: { measure, top, order }, exclude };
}

/** Scoate liniile alese de om, doar dintre rândurile unui ID duplicat cu conținut diferit, și niciodată
 *  toate rândurile aceluiași ID. Unde a rămas un singur rând, ID-ul nu mai e un conflict (fără ⚠). */
export function applyExclusions(records: CleanRecord[], exclude: number[]): { records: CleanRecord[]; excluded: number[] } {
  if (!exclude.length) return { records, excluded: [] };
  const want = new Set(exclude);
  const groups = new Map<string, CleanRecord[]>();
  for (const r of records) {
    if (!r.conflict || !r.id) continue;
    const k = textKey(r.id);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const drop = new Set<number>();
  for (const rows of groups.values()) {
    const out = rows.filter((r) => want.has(r.line));
    if (!out.length || out.length === rows.length) continue;   // nimic ales, sau toate: rămân toate
    for (const r of out) drop.add(r.line);
    if (rows.length - out.length === 1) for (const r of rows) r.conflict = false;
  }
  return { records: records.filter((r) => !drop.has(r.line)), excluded: [...drop].sort((x, y) => x - y) };
}

function parseFilters(raw: unknown): Filters {
  if (!isObj(raw)) return NO_FILTERS;
  const month = (x: unknown) => typeof x === "string" && MONTH_RE.test(x) ? x : null;
  let from = month(raw.from), to = month(raw.to);
  if (from && to && from > to) [from, to] = [to, from];   // capetele inversate: le întorc, nu dau eroare
  // prea lungă = ignorată (nu tăiată: o valoare tăiată n-ar mai potrivi niciun rând)
  const status = typeof raw.status === "string" && raw.status.trim() && raw.status.length <= MAX_TEXT ? raw.status : null;
  const cats: Record<string, string> = {};
  if (isObj(raw.cats)) {
    for (const [col, val] of Object.entries(raw.cats).slice(0, 20)) {
      if (col.length <= MAX_TEXT && typeof val === "string" && val !== "" && val.length <= MAX_TEXT) cats[col] = val;
    }
  }
  return { from, to, status, cats };
}

/** Lista din care omul își alege filtrele: din TOT fișierul, nu din ce a rămas după filtre. */
function filterOptions(a: Analysis, records: CleanRecord[]): ViewInfo["options"] {
  const months = [...new Set(records.map((r) => r.month).filter(Boolean) as string[])].sort();
  const statuses = a.meta.hasStatus ? [...new Set(records.map((r) => r.status).filter((s): s is string => !!s && s.length <= MAX_TEXT))] : [];
  const columns = a.columns.filter((c) => c.role === "category" && c.name.length <= MAX_TEXT).map((c) => {
    const count = new Map<string, number>();
    for (const r of records) { const v = r.cats[c.name]; if (v && v.length <= MAX_TEXT) count.set(v, (count.get(v) ?? 0) + 1); }
    const sorted = [...count.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "ro")).map(([v]) => v);
    return { name: c.name, values: sorted.slice(0, MAX_VALUES).sort((x, y) => x.localeCompare(y, "ro")), more: Math.max(0, sorted.length - MAX_VALUES) };
  });
  return { months, statuses, columns };
}

/** Rândurile care trec de filtre. Un filtru pe o coloană care nu (mai) e categorie se scoate. */
export function applyFilters(a: Analysis, records: CleanRecord[], f: Filters): { records: CleanRecord[]; filters: Filters; noDate: number } {
  const catCols = new Set(a.columns.filter((c) => c.role === "category").map((c) => c.name));
  const cats = Object.fromEntries(Object.entries(f.cats).filter(([col]) => catCols.has(col)));
  const status = a.meta.hasStatus ? f.status : null;
  const period = !!(f.from || f.to) && a.meta.hasDate;
  const from = period ? f.from : null, to = period ? f.to : null;
  let noDate = 0;
  const out = records.filter((r) => {
    if (period) {
      if (!r.month) { noDate++; return false; }
      if (from && r.month < from) return false;
      if (to && r.month > to) return false;
    }
    if (status && r.status !== status) return false;
    for (const [col, val] of Object.entries(cats)) if (r.cats[col] !== val) return false;
    return true;
  });
  return { records: out, filters: { from, to, status, cats }, noDate };
}

/** Rolurile cu care se calculează: cele salvate la upload-urile vechi, apoi corecturile omului. */
export function rolesFor(stored: Record<string, Role> | undefined, view: ViewOptions): Record<string, Role> {
  return { ...(stored ?? {}), ...view.roles };
}

/** Analiza așa cum o vede omul: cu rolurile lui și cu coloanele lui ascunse. Pe fiecare coloană:
 *  `hidden` (ascunsă de el) și `roleShown` (rolul pe care îl vede în listă, chiar dacă o categorie
 *  ascunsă e ignorată în calcul). */
export function analyzeView(raw: string, filename: string, stored: Record<string, Role> | undefined, view: ViewOptions):
  { analysis: Analysis; records: CleanRecord[] } {
  const roles = rolesFor(stored, view);
  let res = analyze(raw, filename, roles);
  const hidden = new Set(view.hide);
  const before = new Map(res.analysis.columns.map((c) => [c.index, { role: c.role, detectedBy: c.detectedBy }]));
  const hiddenCats = res.analysis.columns.filter((c) => hidden.has(c.index) && c.role === "category");
  if (hiddenCats.length) {
    res = analyze(raw, filename, { ...roles, ...Object.fromEntries(hiddenCats.map((c) => [String(c.index), "ignore" as Role])) });
  }
  // o coloană ascunsă își păstrează în listă rolul și eticheta de dinainte de ascundere
  res.analysis.columns = res.analysis.columns.map((c) => {
    const b = before.get(c.index) ?? { role: c.role, detectedBy: c.detectedBy };
    return hidden.has(c.index) ? { ...c, hidden: true, roleShown: b.role, detectedBy: b.detectedBy } : { ...c, hidden: false, roleShown: c.role };
  });

  // filtrele: dashboard-urile, pivotul, raportul și întrebările lucrează doar pe rândurile rămase.
  // Structura fișierului și raportul de curățare rămân despre tot fișierul.
  const a = res.analysis;
  // rândurile scoase de om (dintr-un ID duplicat) lipsesc din tot ce vede el, înainte de filtre
  const ex = applyExclusions(res.records, view.exclude ?? []);
  const all = ex.records;
  const f = applyFilters(a, all, view.filters);
  const active = f.records.length !== all.length || !!(f.filters.from || f.filters.to || f.filters.status || Object.keys(f.filters.cats).length);
  // fără valori în fișier, indicatorii de bani nu au sens: rămâne numărul de comenzi
  // un indicator pe care fișierul nu-l are (bani fără valori, cantitate fără coloană de cantitate) devine
  // numărul de comenzi: alegerea ține de dispozitiv, deci poate veni de la alt fișier
  const hasQty = a.columns.some((c) => c.role === "quantity");
  const m = view.dash.measure;
  const dash: DashOptions = (!a.meta.hasValue && (m === "delivered" || m === "value")) || (!hasQty && m === "qty") ? { ...view.dash, measure: "count" } : view.dash;
  const custom = dash.measure !== DEFAULT_DASH.measure || dash.top !== DEFAULT_DASH.top || dash.order !== DEFAULT_DASH.order;
  if (active || custom || ex.excluded.length) {
    a.dashboards = buildDashboards(f.records, {
      hasStatus: a.meta.hasStatus, hasDate: a.meta.hasDate,
      customer: a.meta.customerColumn ?? undefined, product: a.meta.productColumn ?? undefined,
    }, dash);
  }
  a.view = { filters: f.filters, dash, active, orders: f.records.length, total: all.length, noDate: f.noDate, excluded: ex.excluded, options: filterOptions(a, all) };
  return { analysis: a, records: f.records };
}
