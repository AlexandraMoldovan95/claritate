// Cele 6 dashboard-uri. Doar aritmetică, pe fiecare monedă separat.
// Indicatorul (ce se adună), câte rânduri au clasamentele și ordinea lor vin din alegerile omului
// (core/view.ts); implicit: valoare livrată, top 10, descrescător, adică cifrele de dinainte.

import type { CleanRecord } from "./clean.js";
import { round2 } from "./clean.js";
import { lastDayOfMonth } from "./normalize.js";

/** La fel ca la pivot: valoare livrată, valoare pe toate statusurile, număr de comenzi, cantitate livrată. */
export type Measure = "delivered" | "value" | "count" | "qty";
export const MEASURE_IDS: Measure[] = ["delivered", "value", "count", "qty"];
export interface DashOptions { measure: Measure; top: number; order: "desc" | "asc" }
export const DEFAULT_DASH: DashOptions = { measure: "delivered", top: 10, order: "desc" };
type What = "value" | "count" | "qty";
const whatOf = (m: Measure): What => m === "count" ? "count" : m === "qty" ? "qty" : "value";
const amount = (r: CleanRecord, what: What): number | null => what === "count" ? 1 : what === "qty" ? r.quantity : r.value;
const round3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;

export interface Ranked { name: string; value: number; count: number; share: number }
type PerCur<T> = Record<string, T>;

export interface Dashboards {
  summary: {
    orders: number; customers: number | null; products: number | null;
    period: { from: string; to: string } | null;
    currencies: { currency: string; count: number; total: number; avg: number; median: number; min: number; max: number }[];
    statusCounts: { status: string; count: number }[];
    noValueOrders: number;
  };
  delivered: {
    available: boolean; assumedAll: boolean;
    byCurrency: { currency: string; total: number; count: number }[];
    monthly: { months: string[]; series: PerCur<number[]> } | null;
    topProducts: PerCur<Ranked[]> | null;
  };
  lost: {
    available: boolean;
    byCurrency: { currency: string; lost: number; retur: number; anulata: number; all: number; share: number }[];
    counts: { retur: number; anulata: number; total: number };
    topCustomers: PerCur<{ name: string; value: number; retur: number; anulata: number; count: number }[]> | null;
  };
  months: {
    available: boolean;
    byCurrency: {
      currency: string;
      // amount = indicatorul ales, pe lună (implicit: venitul livrat); zero = luna are comenzi, dar 0 la indicator
      months: { month: string; amount: number; orders: number; zero: boolean; incomplete: boolean; change: number | null }[];
      best: string[]; worst: string[];
    }[];
    incompleteMonth: string | null;
    lastDate: string | null;
  };
  top: {
    customerColumn: string | null; productColumn: string | null;
    customers: PerCur<Ranked[]> | null; products: PerCur<Ranked[]> | null;
    conflicts: { id: string; names: string[] }[];
  };
  health: {
    available: boolean;
    statuses: { status: string; count: number; share: number; values: PerCur<number> }[];   // values: indicatorul ales
    returnRate: number; cancelRate: number; pendingCount: number;
    pending: PerCur<number>;
  };
  /** cu ce s-a calculat: indicatorul, câte rânduri în clasamente, ordinea */
  view: DashOptions;
}

const DELIVERED = "Livrată";
const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));
const withValue = (rs: CleanRecord[]) => rs.filter((r) => r.value !== null) as (CleanRecord & { value: number })[];

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return round2(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}

function currenciesOf(rs: CleanRecord[]): string[] {
  const count = new Map<string, number>();
  for (const r of rs) count.set(r.currency, (count.get(r.currency) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

function rank(rs: CleanRecord[], key: (r: CleanRecord) => string, what: What, o: DashOptions): Ranked[] {
  let total = 0;
  const m = new Map<string, { value: number; count: number }>();
  for (const r of rs) {
    const x = amount(r, what);
    if (x === null) continue;
    const k = key(r);
    const e = m.get(k) ?? { value: 0, count: 0 };
    e.value += x; e.count++; total += x;
    m.set(k, e);
  }
  const dir = o.order === "asc" ? 1 : -1;   // crescător = cei mai mici întâi
  return [...m.entries()]
    .map(([name, e]) => ({ name, value: what === "value" ? round2(e.value) : round3(e.value), count: e.count, share: total ? e.value / total : 0 }))
    .sort((a, b) => dir * (a.value - b.value) || a.name.localeCompare(b.name, "ro"))
    .slice(0, o.top);
}

export function buildDashboards(
  records: CleanRecord[],
  opts: { hasStatus: boolean; hasDate: boolean; customer?: string; product?: string },
  view: DashOptions = DEFAULT_DASH,
): Dashboards {
  const curs = currenciesOf(records);
  const valued = withValue(records);
  const deliveredRows = opts.hasStatus ? valued.filter((r) => r.status === DELIVERED) : valued;
  // ce se adună (valoare / număr / cantitate) și din ce rânduri: livrate (valoare livrată, cantitate) sau toate
  const what = whatOf(view.measure);
  const statusDelivered = opts.hasStatus ? records.filter((r) => r.status === DELIVERED) : records;
  const measureRows = view.measure === "delivered" || view.measure === "qty" ? statusDelivered : records;
  const sumOf = (rs: CleanRecord[], w: What = what) => { let t = 0; for (const r of rs) { const x = amount(r, w); if (x !== null) t += x; } return w === "value" ? round2(t) : round3(t); };

  // ---------------------------------------------------------------- 1. Sumar
  const dates = records.map((r) => r.date).filter(Boolean).sort() as string[];
  const statusCount = new Map<string, number>();
  for (const r of records) if (r.status) statusCount.set(r.status, (statusCount.get(r.status) ?? 0) + 1);
  const distinctOf = (col?: string) => col ? new Set(records.map((r) => r.cats[col])).size : null;

  const summary: Dashboards["summary"] = {
    orders: records.length,
    customers: distinctOf(opts.customer),
    products: distinctOf(opts.product),
    period: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
    currencies: curs.map((c) => {
      const vs = valued.filter((r) => r.currency === c).map((r) => r.value);
      return {
        currency: c, count: vs.length, total: sum(vs),
        avg: vs.length ? round2(vs.reduce((a, b) => a + b, 0) / vs.length) : 0,
        median: median(vs), min: vs.length ? Math.min(...vs) : 0, max: vs.length ? Math.max(...vs) : 0,
      };
    }).filter((c) => c.count > 0),
    statusCounts: [...statusCount.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
    noValueOrders: records.length - valued.length,
  };

  // ---------------------------------------------------------------- 2. Venit livrat
  const monthsAll = [...new Set(records.map((r) => r.month).filter(Boolean) as string[])].sort();
  const delivered: Dashboards["delivered"] = {
    available: valued.length > 0,
    assumedAll: !opts.hasStatus,
    byCurrency: curs.map((c) => {
      const rs = deliveredRows.filter((r) => r.currency === c);
      return { currency: c, total: sum(rs.map((r) => r.value)), count: rs.length };
    }).filter((c) => valued.some((r) => r.currency === c.currency)),
    monthly: opts.hasDate && monthsAll.length ? {
      months: monthsAll,
      series: Object.fromEntries(curs.map((c) => [c, monthsAll.map((m) =>
        sumOf(statusDelivered.filter((r) => r.currency === c && r.month === m)))])),
    } : null,
    topProducts: opts.product ? Object.fromEntries(curs.map((c) => [c, rank(statusDelivered.filter((r) => r.currency === c), (r) => r.cats[opts.product!], what, view)])) : null,
  };

  // ---------------------------------------------------------------- 3. Venit pierdut
  const lost: Dashboards["lost"] = {
    available: opts.hasStatus,
    byCurrency: curs.map((c) => {
      const rs = valued.filter((r) => r.currency === c);
      const retur = sum(rs.filter((r) => r.status === "Retur").map((r) => r.value));
      const anulata = sum(rs.filter((r) => r.status === "Anulată").map((r) => r.value));
      const all = sum(rs.map((r) => r.value));
      return { currency: c, lost: round2(retur + anulata), retur, anulata, all, share: all ? (retur + anulata) / all : 0 };
    }).filter((c) => c.all !== 0 || c.lost !== 0),
    counts: {
      retur: records.filter((r) => r.status === "Retur").length,
      anulata: records.filter((r) => r.status === "Anulată").length,
      total: records.length,
    },
    topCustomers: opts.hasStatus && opts.customer ? Object.fromEntries(curs.map((c) => {
      const m = new Map<string, { value: number; retur: number; anulata: number; count: number }>();
      for (const r of records) {
        if (r.currency !== c || (r.status !== "Retur" && r.status !== "Anulată")) continue;
        const x = amount(r, what);
        if (x === null) continue;
        const k = r.cats[opts.customer!];
        const e = m.get(k) ?? { value: 0, retur: 0, anulata: 0, count: 0 };
        e.value += x; e.count++;
        if (r.status === "Retur") e.retur += x; else e.anulata += x;
        m.set(k, e);
      }
      const fix = what === "value" ? round2 : round3, dir = view.order === "asc" ? 1 : -1;
      return [c, [...m.entries()].map(([name, e]) => ({
        name, value: fix(e.value), retur: fix(e.retur), anulata: fix(e.anulata), count: e.count,
      })).sort((a, b) => dir * (a.value - b.value) || a.name.localeCompare(b.name, "ro")).slice(0, view.top)];
    })) : null,
  };

  // ---------------------------------------------------------------- 4. Luni
  const lastDate = dates.length ? dates[dates.length - 1] : null;
  const lastMonth = lastDate ? lastDate.slice(0, 7) : null;
  const incompleteMonth = lastMonth && lastDate! < lastDayOfMonth(lastMonth) ? lastMonth : null;
  const months: Dashboards["months"] = {
    available: opts.hasDate && monthsAll.length > 0 && valued.length > 0,
    incompleteMonth, lastDate,
    byCurrency: curs.map((c) => {
      const inCur = records.filter((r) => r.currency === c && r.month);
      const ms = [...new Set(inCur.map((r) => r.month!))].sort();
      let prev: number | null = null;
      const rows = ms.map((m) => {
        const amt = sumOf(measureRows.filter((r) => r.currency === c && r.month === m));
        const change: number | null = prev === null ? null : prev === 0 ? null : (amt - prev) / prev;
        prev = amt;
        return {
          month: m, amount: amt, orders: inCur.filter((r) => r.month === m).length,
          zero: amt === 0, incomplete: m === incompleteMonth, change,
        };
      });
      const vals = rows.map((r) => r.amount);
      const max = Math.max(...vals), min = Math.min(...vals);
      return {
        currency: c, months: rows,
        best: rows.length ? rows.filter((r) => r.amount === max).map((r) => r.month) : [],
        worst: rows.length ? rows.filter((r) => r.amount === min).map((r) => r.month) : [],
      };
    }).filter((x) => x.months.length > 0),
  };

  // ---------------------------------------------------------------- 5. Top
  const conflictIds = [...new Set(records.filter((r) => r.conflict && r.id).map((r) => r.id!))];
  const top: Dashboards["top"] = {
    customerColumn: opts.customer ?? null,
    productColumn: opts.product ?? null,
    customers: opts.customer ? Object.fromEntries(curs.map((c) => [c, rank(measureRows.filter((r) => r.currency === c), (r) => r.cats[opts.customer!], what, view)])) : null,
    products: opts.product ? Object.fromEntries(curs.map((c) => [c, rank(measureRows.filter((r) => r.currency === c), (r) => r.cats[opts.product!], what, view)])) : null,
    conflicts: conflictIds.map((id) => ({
      id,
      names: [...new Set(records.filter((r) => r.id === id).map((r) => opts.customer ? r.cats[opts.customer] : ""))].filter(Boolean),
    })),
  };

  // ---------------------------------------------------------------- 6. Sănătate
  const n = records.length || 1;
  const health: Dashboards["health"] = {
    available: opts.hasStatus,
    statuses: [...statusCount.entries()].sort((a, b) => b[1] - a[1]).map(([status, count]) => ({
      status, count, share: count / n,
      values: Object.fromEntries(curs.map((c) => [c,
        sumOf(records.filter((r) => r.currency === c && r.status === status))])),
    })),
    returnRate: (statusCount.get("Retur") ?? 0) / n,
    cancelRate: (statusCount.get("Anulată") ?? 0) / n,
    pendingCount: statusCount.get("În curs") ?? 0,
    pending: Object.fromEntries(curs.map((c) => [c,
      sum(valued.filter((r) => r.currency === c && r.status === "În curs").map((r) => r.value))])),
  };

  return { summary, delivered, lost, months, top, health, view };
}
