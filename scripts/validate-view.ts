// Test manual (decizia din 7.12.2026): după upload, pe server nu se mai schimbă nimic. Fiecare om își
// trimite alegerile (roluri corectate, coloane ascunse…) odată cu cererea; serverul calculează pe ele și
// nu le salvează. Rutele HTTP reale, stocare în memorie.
// Rulare:  npx tsx scripts/validate-view.ts
import { readFileSync } from "node:fs";
import { createApp } from "../backend/app.ts";
import { memoryStore } from "../backend/db.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("OK:", msg);
}

const app = createApp({ store: memoryStore(), readStatic: async () => null });
const csv = readFileSync(new URL("../public/examples/vanzari_2026.csv", import.meta.url), "utf8");
const json = (body: unknown) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
type A = { analysis: { meta: { customerColumn: string; productColumn: string }; columns: { index: number; name: string; role: string; roleShown: string; hidden: boolean; detectedBy: string }[]; dashboards: { top: { customers: Record<string, { name: string }[]> } } } };

const up = await (await app.request("/api/upload", json({ filename: "v.csv", text: csv }))).json() as { id: string } & A;
const id = up.id;
const client = up.analysis.columns.find((c) => c.name === up.analysis.meta.customerColumn)!;
const status = up.analysis.columns.find((c) => c.role === "status")!;
assert(!("editKey" in up), "upload-ul nu mai întoarce nicio cheie");

// 1. rolurile corectate de om: doar pentru calculul lui
const mine = await (await app.request(`/api/view?id=${id}`, json({ view: { roles: { [client.index]: "text" } } }))).json() as A;
assert(mine.analysis.meta.customerColumn !== client.name, `cu rolul corectat, „${client.name}” nu mai e coloana de client`);
assert(mine.analysis.columns.find((c) => c.index === client.index)!.detectedBy === "manual", "coloana corectată apare „aleasă de tine”");
const others = await (await app.request(`/api/view?id=${id}`)).json() as A;
assert(others.analysis.meta.customerColumn === client.name, "altcineva (GET, fără alegeri) vede rolurile detectate");
assert((await app.request(`/api/set-roles?id=${id}`, json({ overrides: { [client.index]: "ignore" } }))).status === 404, "ruta care salva rolurile pe server nu mai există (404)");
const after = await (await app.request(`/api/view?id=${id}`)).json() as A;
assert(after.analysis.meta.customerColumn === client.name, "și nimic nu s-a salvat pe server");

// 2. coloane ascunse: o categorie dispare din calcule; o coloană de calcul rămâne în calcule
const hid = await (await app.request(`/api/view?id=${id}`, json({ view: { hide: [client.index, status.index] } }))).json() as A;
const hc = hid.analysis.columns.find((c) => c.index === client.index)!, hs = hid.analysis.columns.find((c) => c.index === status.index)!;
assert(hc.hidden && hc.role === "ignore" && hc.roleShown === "category", "categoria ascunsă e ignorată în calcul, dar în listă rămâne „categorie”");
assert(hid.analysis.meta.customerColumn !== client.name, "și nu mai apare în topul de clienți");
assert(hs.hidden && hs.role === "status", "statusul ascuns rămâne status în calcule (doar ascuns din tabele)");

// 3. pivotul, raportul și întrebările folosesc aceleași alegeri
const piv = await app.request(`/api/pivot?id=${id}&rows=${encodeURIComponent(client.name)}`, json({ view: { hide: [client.index] } }));
assert(piv.status === 400, "pivotul nu poate pune pe rânduri o coloană ascunsă (pagina revine la pivotul implicit)");
const pivOk = await app.request(`/api/pivot?id=${id}`, json({ view: { hide: [client.index] } }));
assert(pivOk.status === 200, "pivotul implicit merge cu coloana ascunsă");
const rep = await app.request(`/api/report?id=${id}`, json({ view: { roles: { [client.index]: "text" } } }));
assert(rep.status === 200 && ((await rep.json()) as { meta: { customerColumn: string } }).meta.customerColumn !== client.name, "raportul folosește rolurile omului");
const ask = await app.request(`/api/ask?id=${id}`, json({ question: "Care este venitul livrat total?", view: { roles: {} } }));
assert(ask.status === 200, "întrebările merg cu alegerile omului în corp");

// 4. filtrele: dashboard-urile, pivotul, raportul și întrebările lucrează pe rândurile rămase
type V = A & { analysis: { view: { active: boolean; orders: number; total: number; filters: { cats: Record<string, string> } }; dashboards: { summary: { orders: number } } } };
const filters = { from: "2026-06", to: "2026-08", status: "Livrată", cats: { Client: "Hermes Logistics" } };
const fv = await (await app.request(`/api/view?id=${id}`, json({ view: { filters } }))).json() as V;
assert(fv.analysis.view.active && fv.analysis.view.orders === 5 && fv.analysis.view.total === 129, `filtrat: ${fv.analysis.view.orders} din ${fv.analysis.view.total} comenzi (Hermes Logistics, livrate, iun.–aug.)`);
assert(fv.analysis.dashboards.summary.orders === 5, "sumarul numără doar comenzile rămase");
const fp = await (await app.request(`/api/pivot?id=${id}&measure=count`, json({ view: { filters } }))).json() as { pivot: { grand: number } };
assert(fp.pivot.grand === 5, `pivotul (număr de comenzi) vede doar cele 5 (${fp.pivot.grand})`);
const fr = await (await app.request(`/api/report?id=${id}`, json({ view: { filters } }))).json() as { dashboards: { summary: { orders: number } } };
assert(fr.dashboards.summary.orders === 5, "raportul e pe datele filtrate");
const fa = await (await app.request(`/api/ask?id=${id}`, json({ question: "Câte comenzi sunt?", view: { filters } }))).json() as { answer: { matched: number } };
assert(fa.answer.matched === 5, `întrebarea e pe datele filtrate (${fa.answer.matched} rânduri folosite)`);
const other = await (await app.request(`/api/view?id=${id}`)).json() as V;
assert(!other.analysis.view.active && other.analysis.view.orders === 129, "altcineva vede tot fișierul");
const up2 = await (await app.request("/api/upload", json({ filename: "v2.csv", text: csv }))).json() as { id: string };
const cmpRes = await (await app.request(`/api/compare?a=${id}&b=${up2.id}`, json({ views: { [id]: { filters } } }))).json() as { compare: { kpis: { label: string; a: number }[] } };
const allOrders = cmpRes.compare.kpis.find((k) => /toate/i.test(k.label));
assert(!allOrders || allOrders.a === 129, `comparația ignoră filtrele dashboard-ului (${allOrders ? allOrders.label + ": " + allOrders.a : "fără rând „toate comenzile”"})`);

// 5. indicatorul, topul și ordinea
type D = { analysis: { dashboards: { view: { measure: string; top: number; order: string }; top: { customers: Record<string, { value: number }[]> } } } };
const dv = await (await app.request(`/api/view?id=${id}`, json({ view: { measure: "count", top: 5, order: "asc" } }))).json() as D;
const tc = dv.analysis.dashboards.top.customers.RON;
assert(dv.analysis.dashboards.view.measure === "count" && tc.length === 5 && tc.every((c, i) => i === 0 || tc[i - 1].value <= c.value), "număr de comenzi, top 5, crescător: 5 rânduri, de la cel mai mic");
const dd = await (await app.request(`/api/view?id=${id}`, json({ view: { measure: "profit", top: 99, order: "x" } }))).json() as D;
assert(JSON.stringify(dd.analysis.dashboards.view) === JSON.stringify({ measure: "delivered", top: 10, order: "desc" }), "valori nevalide → indicatorul, topul și ordinea implicite");

// 6. din recenzia din 7.12.2026: ce vine de la alt fișier sau e prea lung nu dă rezultate goale fără explicație
const noQty = "Client,Valoare\nANA,10\nBOB,20\nANA,5\n";
const up3 = await (await app.request("/api/upload", json({ filename: "fara-cantitate.csv", text: noQty }))).json() as { id: string };
const nq = await (await app.request(`/api/view?id=${up3.id}`, json({ view: { measure: "qty" } }))).json() as D;
assert(nq.analysis.dashboards.view.measure === "count", "cantitate aleasă pe alt fișier, aici fără coloană de cantitate → număr de comenzi");
const longVal = "x".repeat(600);
const lv = await (await app.request(`/api/view?id=${id}`, json({ view: { filters: { cats: { Client: longVal } } } }))).json() as V;
assert(!lv.analysis.view.active && lv.analysis.view.orders === 129, "o valoare de filtru prea lungă se ignoră (nu se taie ca să nu mai potrivească nimic)");
const csvAsk = await app.request(`/api/ask?id=${id}&format=csv`, json({ question: "Câte comenzi sunt?", view: { hide: [client.index] } }));
const head = (await csvAsk.text()).split("\r\n")[0];
assert(csvAsk.status === 200 && !head.split(";").includes(client.name), `CSV-ul comenzilor nu conține coloana ascunsă (antet: ${head.replace("﻿", "")})`);
const cmpHide = await (await app.request(`/api/compare?a=${id}&b=${up2.id}`, json({ views: { [id]: { hide: [client.index] } } }))).json() as { compare: { matches: { a: string }[] } };
assert(cmpHide.compare.matches.some((m) => m.a === client.name), "comparația folosește doar rolurile: o coloană ascunsă pe dashboard rămâne în comparație");

// 7. ce nu e valid se ignoră, nu strică nimic
const junk = await app.request(`/api/view?id=${id}`, json({ view: { roles: { "x": "date", [client.index]: "admin" }, hide: ["1", -3, 99999] } }));
const j = await junk.json() as A;
assert(junk.status === 200 && j.analysis.meta.customerColumn === client.name && j.analysis.columns.every((c) => !c.hidden), "alegeri invalide: ignorate, dashboard-ul neschimbat");

console.log("\nToate verificările au trecut.");
