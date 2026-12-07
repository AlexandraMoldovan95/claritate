// Ce vrea să vadă fiecare om (decizia din 7.12.2026): după upload, pe server nu se mai schimbă nimic.
// Personalizările stau în browserul fiecăruia și vin odată cu fiecare cerere, ca serverul să calculeze
// pe ele; nu se salvează. Aici: citirea lor verificată, câmp cu câmp, și aplicarea lor pe analiză.
// Orice altceva primit e ignorat.

import { analyze, type Analysis } from "./analyze.js";
import type { CleanRecord } from "./clean.js";
import { ROLE_LABELS, type Role } from "./detect.js";

export interface ViewOptions {
  /** rolurile corectate de om (indexul coloanei → rol), peste cele detectate */
  roles: Record<string, Role>;
  /** coloanele ascunse de om (indexuri). O coloană de categorie ascunsă nu mai intră nicăieri;
   *  una folosită în calcule (dată, sumă, monedă, status…) rămâne în calcule și e doar ascunsă din tabele. */
  hide: number[];
}

export const DEFAULT_VIEW: ViewOptions = { roles: {}, hide: [] };

const MAX_COLUMNS = 300;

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
  return { roles, hide };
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
  return res;
}
