// Teste pentru partea care calculează. Rulare: deno test --allow-read tests/
// Valorile de referință au fost calculate independent cu pluginul data
// (docs/explore-vanzari_2026.md, docs/validate-vanzari_enterprise_b2b_2026.md).

import { deepStrictEqual as assertEquals, ok as assert } from "node:assert";
import { analyze, AnalysisError } from "../backend/core/analyze.ts";
import { answerQuestion } from "../backend/core/ask.ts";
import { answerCompare } from "../backend/core/compare.ts";
import { parseNumber, parseDate, normalizeStatus, looksNumeric } from "../backend/core/normalize.ts";
import { csvField } from "../backend/core/csv.ts";
import { kvUploadLimiter } from "../backend/upload-limit.ts";
import { analyzeView, DEFAULT_VIEW, parseView, rolesFor } from "../backend/core/view.ts";

const load = (f: string) => Deno.readTextFile(new URL(`../public/examples/${f}`, import.meta.url));
const byCur = <T extends { currency: string }>(xs: T[], c: string) => xs.find((x) => x.currency === c)!;

Deno.test("vanzari_2026: curățare și cifre de referință", async () => {
  const { analysis: a } = analyze(await load("vanzari_2026.csv"), "vanzari_2026.csv");
  const r = a.report, d = a.dashboards;
  assertEquals(a.meta.headerLine, 5);
  assertEquals([r.empty, r.totals, r.duplicates, r.kept], [3, 7, 6, 129]);
  assertEquals([d.summary.customers, d.summary.products], [14, 8]);
  assertEquals(byCur(d.delivered.byCurrency, "RON").total, 265882.81);
  assertEquals(byCur(d.delivered.byCurrency, "EUR").total, 29475.32);
  assertEquals(byCur(d.lost.byCurrency, "RON").lost, 69131.3);
  assertEquals(byCur(d.lost.byCurrency, "EUR").lost, 8745.9);
  assertEquals(byCur(d.summary.currencies, "RON").median, 2343.61);
  const ron = byCur(d.months.byCurrency, "RON");
  assertEquals([ron.best, ron.worst], [["2026-06"], ["2026-05"]]);
  assertEquals(d.months.incompleteMonth, "2026-08");
});

Deno.test("enterprise_b2b: ID dublu cu conținut diferit e păstrat și semnalat", async () => {
  const { analysis: a } = analyze(await load("vanzari_enterprise_b2b_2026.csv"), "b2b.csv");
  const d = a.dashboards;
  assertEquals(a.report.kept, 69);
  assert(a.report.conflicts.some((c) => c.id === "CMD-400003"));
  assertEquals(byCur(d.delivered.byCurrency, "RON").total, 95268.05);
  assertEquals(byCur(d.delivered.byCurrency, "EUR").total, 6550.59);
  assertEquals(byCur(d.lost.byCurrency, "RON").lost, 225081.41);
  assertEquals(byCur(d.lost.byCurrency, "EUR").lost, 24458.2);
  assertEquals(d.health.pending, { RON: 160943.09, EUR: 9525.84 });
  // lunile cu comenzi, dar fără livrări, intră cu 0 și pot fi „cea mai slabă”
  assertEquals(byCur(d.months.byCurrency, "RON").worst, ["2026-01", "2026-02"]);
  assertEquals(byCur(d.months.byCurrency, "RON").best, ["2026-08"]);
  assertEquals(byCur(d.months.byCurrency, "EUR").best, ["2026-04"]);
  assertEquals(d.top.customers!.RON.slice(0, 3).map((x) => [x.name, x.value]), [
    ["Global Spedition SRL", 22757.45], ["Sirius Retail Group", 21797.05], ["Oltenia Power SA", 15418.08],
  ]);
});

Deno.test("ID dublu: rândurile exact ca în fișier, iar omul poate scoate unul (doar pentru el)", async () => {
  const csv = await load("vanzari_enterprise_b2b_2026.csv");
  const all = analyzeView(csv, "b2b.csv", {}, DEFAULT_VIEW);
  const c = all.analysis.report.conflicts.find((x) => x.id === "CMD-400003")!;
  // rândurile 8 și 51, cu celulele exact cum sunt în fișier, și cum le-a citit aplicația
  assertEquals(c.rows.map((r) => r.line), [8, 51]);
  assertEquals(c.rows[0].raw, ["CMD-400003", "In curs", "Med Expert Clinic", "Abonament Platforma B2B", "2", "EUR", "75,19", "22.06.2026"]);
  assertEquals(c.rows[1].raw.slice(1, 3), ["LIVRATA", "Vectra Industrial"]);
  assertEquals([c.rows[1].status, c.rows[1].currency, c.rows[1].value, c.rows[1].date], ["Livrată", "RON", 11298.81, "2026-06-04"]);
  assert(all.analysis.dashboards.top.conflicts.length === 1);

  // scoate linia 51: venitul livrat în RON scade exact cu ea, comenzile 69 → 68, avertismentul dispare
  const v51 = analyzeView(csv, "b2b.csv", {}, parseView({ exclude: [51] }));
  assertEquals(v51.analysis.view!.excluded, [51]);
  assertEquals([v51.analysis.view!.total, v51.records.length], [68, 68]);
  assertEquals(byCur(v51.analysis.dashboards.delivered.byCurrency, "RON").total, 83969.24);   // 95.268,05 − 11.298,81
  assertEquals(v51.analysis.dashboards.top.conflicts, []);
  assert(!v51.analysis.dashboards.top.customers!.RON.some((x) => x.name === "Vectra Industrial"), "Vectra avea în RON doar linia 51");
  assert(v51.analysis.report.conflicts.some((x) => x.id === "CMD-400003"), "raportul de curățare rămâne despre tot fișierul");
  // scoate linia 8 (EUR, În curs): livratul nu se schimbă, comanda în curs dispare
  const v8 = analyzeView(csv, "b2b.csv", {}, parseView({ exclude: [8] }));
  assertEquals(byCur(v8.analysis.dashboards.delivered.byCurrency, "RON").total, 95268.05);
  assertEquals(v8.analysis.dashboards.health.pending.EUR, 9375.46);   // 9.525,84 − 150,38 (2 × 75,19)

  // nu se pot scoate toate rândurile aceluiași ID, nici un rând care nu e dintr-un ID dublu
  const both = analyzeView(csv, "b2b.csv", {}, parseView({ exclude: [8, 51] }));
  assertEquals([both.analysis.view!.excluded, both.records.length], [[], 69]);
  const other = analyzeView(csv, "b2b.csv", {}, parseView({ exclude: [7, 9] }));
  assertEquals([other.analysis.view!.excluded, other.records.length], [[], 69]);
  // ce vine din pagină e verificat: doar numere întregi pozitive, fără dubluri
  assertEquals(parseView({ exclude: ["8", -1, 1.5, 51, 51, null] }).exclude, [51]);
  assertEquals(parseView({}).exclude, []);
});

Deno.test("întrebări: „a scăzut” pe un fișier e refuzat (nu clasamentul obișnuit); „compară iunie cu iulie”; „rata retururilor”", async () => {
  const { analysis, records } = analyze(await load("vanzari_2026.csv"), "v.csv");
  const ask = (q: string) => answerQuestion(q, analysis, records);
  for (const q of ["Ce client a scăzut cel mai mult?", "Care produs a crescut cel mai mult?", "Au scăzut vânzările?", "Cine a avut cea mai mare creștere din iunie în iulie?"]) {
    const r = await ask(q);
    assert(!r.answer && /două perioade/.test(r.error ?? ""), `${q} → ${r.error ?? "a răspuns în loc să refuze"}`);
  }
  // permis: o lună față de alta, totalul fiecărei luni și diferența
  const mm = await ask("Cu cât au crescut vânzările în iulie față de iunie?");
  assert(mm.answer && mm.plan!.compare, "lună față de lună rămâne permis");
  const series = await ask("Cum au crescut vânzările pe luni?");
  assert(series.answer && series.plan!.groupBy === "luna", `seria pe luni rămâne permisă (${series.error ?? ""})`);
  // „compară … cu …” = „… față de …”: pe luni, nu o singură sumă
  const cmp = await ask("Compară vânzările din iunie cu iulie");
  assert(cmp.plan!.compare && cmp.plan!.groupBy === "luna", "„compară iunie cu iulie” = pe luni, cu diferența");
  // „rata retururilor” = „rata de retur”
  const r1 = await ask("Care e rata retururilor?"), r2 = await ask("Care e rata de retur?");
  assert(r1.answer, r1.error);
  assertEquals(r1.answer!.text, r2.answer!.text);
  // la comparația între două fișiere, „ce client a scăzut cel mai mult” merge în continuare
  const side = async (f: string) => ({ id: f, filename: f, ...analyze(await load(f), f) });
  const two = answerCompare("Ce client a scăzut cel mai mult?", await side("vanzari_2025.csv"), await side("vanzari_2026.csv"));
  assert(two.answer && !two.error, `comparația: ${two.error}`);
});

Deno.test("toate cele 4 exemple se încarcă fără erori", async () => {
  for (const f of ["vanzari_2026.csv", "vanzari_distributie_2026.csv", "vanzari_enterprise_b2b_2026.csv", "vanzari_servicii_cloud_2026.csv"]) {
    const { analysis: a } = analyze(await load(f), f);
    assert(a.report.kept > 0, f);
    assert(a.dashboards.delivered.available, f);
  }
});

Deno.test("CSV sintetic: ; ca separator, numere englezești, fără status, coloane în altă ordine", () => {
  const csv = [
    "Export generat automat;;;",
    "",
    "amount;customer;order date;region",
    "1,250.50;Alpha Ltd;2026-03-02;North",
    "300;alpha ltd;2026-03-15;North",
    ";;;",
    "$ 99.99;Beta Inc;2026-04-01;South",
    "TOTAL;;;1650.49",
  ].join("\n");
  const { analysis: a } = analyze(csv, "sintetic.csv");
  assertEquals(a.meta.delimiter, ";");
  assertEquals(a.report.kept, 3);
  assertEquals(a.report.empty, 1);
  assertEquals(a.report.totals, 1);
  // fără coloană de status: nu inventăm „venit pierdut”
  assertEquals(a.dashboards.lost.available, false);
  assertEquals(a.dashboards.health.available, false);
  // „alpha ltd” e unificat cu „Alpha Ltd”
  assertEquals(a.dashboards.summary.customers, 2);
});

Deno.test("fișiere care nu se pot analiza dau eroare clară, nu crash", () => {
  for (const bad of ["", "   \n\n", "doar un cuvânt"]) {
    let err: unknown = null;
    try { analyze(bad, "x.csv"); } catch (e) { err = e; }
    assert(err instanceof AnalysisError, JSON.stringify(bad));
  }
});

Deno.test("normalizare: numere, date, statusuri", () => {
  assertEquals(parseNumber("1.841,86", ",")?.value, 1841.86);
  assertEquals(parseNumber("1,841.86", ".")?.value, 1841.86);
  assertEquals(parseNumber("RON 2.500", ",")?.value, 2500);
  assertEquals(looksNumeric("CMD-100043"), false);
  assertEquals(parseDate("09.01.2026", "dmy"), "2026-01-09");
  assertEquals(normalizeStatus("livrat"), "Livrată");
  assertEquals(normalizeStatus("ANULAT"), "Anulată");
  assertEquals(normalizeStatus("returnat"), "Retur");
  assertEquals(normalizeStatus("in curs"), "În curs");
});

Deno.test("întrebări: codul calculează, planul fără model (reguli)", async () => {
  const { analysis, records } = analyze(await load("vanzari_enterprise_b2b_2026.csv"), "b2b.csv");
  const total = await answerQuestion("Care este venitul livrat total?", analysis, records);
  assertEquals(total.answer!.rows.map((r) => r.value).sort((x, y) => x - y), [6550.59, 95268.05]);
  const anul = await answerQuestion("Câte comenzi au fost anulate?", analysis, records);
  assertEquals(anul.answer!.rows[0].value, 12);
  const off = await answerQuestion("Ce vreme e mâine?", analysis, records);
  assert(!off.answer && off.error);
});

Deno.test("un plan invalid venit de la model e respins, nu executat", async () => {
  const { analysis, records } = analyze(await load("vanzari_2026.csv"), "v.csv");
  const evil = async () => ({ answerable: true, metric: "sum", field: "DROP TABLE", filters: [{ column: "nu-exista", op: "eq", value: "x" }] });
  const res = await answerQuestion("Care e venitul livrat total?", analysis, records, evil);
  // fie cade pe reguli, fie refuză; niciodată nu calculează pe o coloană inventată
  assert(res.source === "reguli" || !!res.error);
});

Deno.test("plasa de siguranță corectează planurile greșite văzute live la model", async () => {
  const { analysis, records } = analyze(await load("vanzari_enterprise_b2b_2026.csv"), "b2b.csv");
  // 1) modelul a dat toate lunile, fără status, pentru „cea mai slabă lună”
  const badMonth = async () => ({ answerable: true, metric: "sum", field: "valoare", filters: [], groupBy: "luna", sort: "asc", limit: 10 });
  const m = await answerQuestion("Care a fost cea mai slabă lună?", analysis, records, badMonth);
  assertEquals(m.source, "model");
  assertEquals(m.answer!.rows.filter((r) => r.currency === "RON").map((r) => [r.group, r.value]), [["ianuarie 2026", 0], ["februarie 2026", 0]]);
  // 2) modelul a pus și Anulată la „retururi”
  const badRetur = async () => ({ answerable: true, metric: "sum", field: "valoare", filters: [{ column: "status", op: "in", value: ["Retur", "Anulată"] }], groupBy: null, sort: "desc", limit: 10 });
  const r = await answerQuestion("Cât am pierdut în total din retururi?", analysis, records, badRetur);
  const ron = r.answer!.rows.find((x) => x.currency === "RON")!.value;
  const lostRon = analysis.dashboards.lost.byCurrency.find((x) => x.currency === "RON")!;
  assertEquals(ron, lostRon.retur);
});

Deno.test("CSV care nu e de vânzări: coloana numerică se poate folosi cu numele ei real", async () => {
  const csv = "Nume,Clasa,Materie,Nota,Data\nIon Popescu,9A,Matematica,8,12.02.2026\nAna Ionescu,9A,Matematica,10,12.02.2026\nIon Popescu,9A,Romana,7,15.02.2026\nana ionescu,9A,Romana,9,15.02.2026\n,,,,\nMihai Radu,9B,Matematica,6,20.03.2026\n";
  const { analysis, records } = analyze(csv, "note.csv");
  // modelul folosește numele din fișier („Nota”), nu numele intern
  const byRealName = async () => ({ answerable: true, metric: "avg", field: "Nota", filters: [{ column: "Materie", op: "eq", value: "Matematica" }], groupBy: null, sort: "desc", limit: 10 });
  const a = await answerQuestion("Care e media notelor la matematica?", analysis, records, byRealName);
  assertEquals(a.source, "model");
  assertEquals(a.answer!.rows[0].value, 8);
  // modelul refuză, dar regulile înțeleg întrebarea
  const refuses = async () => ({ answerable: false, reason: "nu există coloana nota" });
  const b = await answerQuestion("Care elev are cea mai mare medie?", analysis, records, refuses);
  assertEquals(b.source, "reguli");
  assertEquals(b.answer!.rows.map((r) => [r.group, r.value]), [["Ana Ionescu", 9.5]]);
});

Deno.test("CSV descărcat: o formulă dintr-un fișier urcat nu poate rula în Excel", () => {
  // text pe care Excel l-ar rula: primește un apostrof în față
  assertEquals(csvField('=HYPERLINK("https://x.test","Click")'), `"'=HYPERLINK(""https://x.test"",""Click"")"`);
  assertEquals(csvField("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assertEquals(csvField("@SUM(A1:A9)"), "'@SUM(A1:A9)");
  assertEquals(csvField("-2+3"), "'-2+3");
  assertEquals(csvField("\t=1"), "'\t=1");
  // numerele și textul obișnuit rămân cum sunt
  assertEquals(csvField("-12,50"), "-12,50");
  assertEquals(csvField("+3"), "+3");
  assertEquals(csvField("1.234,56"), "1.234,56");
  assertEquals(csvField("-"), "-");
  assertEquals(csvField("Solaris Energy"), "Solaris Energy");
  // separatorul, ghilimelele și rândurile noi pun celula în ghilimele, ca înainte
  assertEquals(csvField("Med; Expert"), '"Med; Expert"');
  assertEquals(csvField('a "b"'), '"a ""b"""');
});

Deno.test("limita de încărcări: 30 pe oră de la un client, 1.000 pe zi în total", async () => {
  const counts = new Map<string, number>();
  const expiries = new Map<string, number>();
  const kv = {
    incr: (k: string) => { const n = (counts.get(k) ?? 0) + 1; counts.set(k, n); return Promise.resolve(n); },
    expire: (k: string, s: number) => { expiries.set(k, s); return Promise.resolve(1); },
  };
  let t = new Date("2026-12-06T10:15:00Z");
  const lim = kvUploadLimiter(kv, { perClientPerHour: 3, perDay: 5 }, () => t);
  assertEquals([await lim.check("1.1.1.1"), await lim.check("1.1.1.1"), await lim.check("1.1.1.1")], [null, null, null]);
  assertEquals(await lim.check("1.1.1.1"), "client");          // al 4-lea în aceeași oră
  assertEquals(await lim.check("2.2.2.2"), null);              // alt client are voie
  assert(expiries.get("upload_rl:client:1.1.1.1:2026-12-06T10") === 3600, "fereastra pe oră expiră după o oră");
  t = new Date("2026-12-06T11:05:00Z");                        // ora următoare: clientul are voie din nou
  assertEquals(await lim.check("1.1.1.1"), null);
  assertEquals(await lim.check("3.3.3.3"), "day");             // a 6-a reușită de azi depășește plafonul zilei (5)
});

Deno.test("rolurile corectate de un om: verificate, doar pentru calculul lui", async () => {
  // ce vine din pagină: doar index → rol cunoscut; restul se ignoră, fără eroare
  const v = parseView({ roles: { "2": "ignore", "3": "category", "x": "date", "4": "admin", "5": 7 }, extra: true });
  assertEquals(v.roles, { "2": "ignore", "3": "category" });
  assertEquals(parseView(null), DEFAULT_VIEW);
  assertEquals(parseView("roles"), DEFAULT_VIEW);
  // corecturile omului trec peste rolurile salvate la upload-urile vechi
  assertEquals(rolesFor({ "1": "text", "2": "date" }, v), { "1": "text", "2": "ignore", "3": "category" });
  // și schimbă calculul: coloana de client ignorată → topul trece pe următoarea categorie
  const csv = await load("vanzari_2026.csv");
  const base = analyze(csv, "v.csv").analysis;
  const clientIdx = base.columns.find((c) => c.name === base.meta.customerColumn)!.index;
  const mine = analyze(csv, "v.csv", rolesFor({}, parseView({ roles: { [clientIdx]: "ignore" } }))).analysis;
  assert(mine.meta.customerColumn !== base.meta.customerColumn, "altă coloană devine „client”");
  assertEquals(analyze(csv, "v.csv").analysis.meta.customerColumn, base.meta.customerColumn);   // ceilalți: neschimbat
});

Deno.test("filtrele: perioadă, status, client; cifrele se recalculează doar pe rândurile rămase", async () => {
  const csv = await load("vanzari_2026.csv");
  const all = analyzeView(csv, "v.csv", {}, DEFAULT_VIEW);
  assertEquals([all.analysis.view!.active, all.analysis.view!.orders], [false, 129]);
  // perioada iunie–august, doar livrate, doar Hermes Logistics: fiecare rând rămas respectă toate trei
  const f = { from: "2026-08", to: "2026-06", status: "Livrată", cats: { Client: "Hermes Logistics", Necunoscuta: "x" } };
  const v = analyzeView(csv, "v.csv", {}, parseView({ filters: f }));
  const info = v.analysis.view!;
  assertEquals([info.filters.from, info.filters.to], ["2026-06", "2026-08"]);   // capetele inversate, întoarse
  assertEquals(info.filters.cats, { Client: "Hermes Logistics" });               // coloana necunoscută, scoasă
  assert(info.active && info.orders > 0 && info.orders < 129, "au rămas " + info.orders + " comenzi");
  assert(v.records.every((r) => r.month! >= "2026-06" && r.month! <= "2026-08" && r.status === "Livrată" && r.cats.Client === "Hermes Logistics"));
  // dashboard-urile sunt pe rândurile rămase: venitul livrat în RON = suma lor, calculată separat
  const ron = v.records.filter((r) => r.currency === "RON").reduce((s, r) => s + (r.value ?? 0), 0);
  assertEquals(byCur(v.analysis.dashboards.delivered.byCurrency, "RON").total, Math.round(ron * 100) / 100);
  assertEquals(v.analysis.dashboards.summary.orders, info.orders);
  // structura și curățarea rămân despre tot fișierul; listele de filtre la fel
  assertEquals(v.analysis.report.kept, 129);
  assertEquals(info.options.months.length, all.analysis.view!.options.months.length);
  assertEquals(info.options.columns.find((c) => c.name === "Client")!.values.length, 14);
});

Deno.test("indicatorul, topul și ordinea: număr de comenzi, cantitate, top 5 crescător", async () => {
  const csv = await load("vanzari_2026.csv");
  const def = analyzeView(csv, "v.csv", {}, DEFAULT_VIEW).analysis.dashboards;
  // implicit: aceleași cifre ca analiza simplă
  assertEquals(def.top.customers, analyze(csv, "v.csv").analysis.dashboards.top.customers);
  assertEquals(def.view, { measure: "delivered", top: 10, order: "desc" });
  // număr de comenzi, top 20: fiecare client numără toate comenzile lui în RON, oricare ar fi statusul
  const cnt = analyzeView(csv, "v.csv", {}, parseView({ measure: "count", top: 20 })).analysis;
  const ronOrders = analyze(csv, "v.csv").records.filter((r) => r.currency === "RON");
  const ronTotal = cnt.dashboards.top.customers!.RON.reduce((s, c) => s + c.value, 0);
  assertEquals(ronTotal, ronOrders.length);
  // pe luni, numărul de comenzi = coloana „Comenzi” din aceeași lună
  for (const m of byCur(cnt.dashboards.months.byCurrency, "RON").months) assertEquals(m.amount, m.orders);
  // top 5 crescător: 5 rânduri, de la cel mai mic în sus
  const asc = analyzeView(csv, "v.csv", {}, parseView({ measure: "count", top: 5, order: "asc" })).analysis.dashboards.top.customers!.RON;
  assertEquals(asc.length, 5);
  assert(asc.every((c, i) => i === 0 || asc[i - 1].value <= c.value), "ordonat crescător");
  // cantitate: doar comenzile livrate, suma cantităților
  const qty = analyzeView(csv, "v.csv", {}, parseView({ measure: "qty", top: 20 })).analysis.dashboards.top.products!.RON;
  const delivered = ronOrders.filter((r) => r.status === "Livrată").reduce((s, r) => s + (r.quantity ?? 0), 0);
  assertEquals(qty.reduce((s, p) => s + p.value, 0), delivered);
  // valori nevalide: ignorate, rămân cele implicite
  assertEquals(parseView({ measure: "profit", top: 7, order: "sideways" }).dash, { measure: "delivered", top: 10, order: "desc" });
});
