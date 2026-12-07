// Test manual (review de securitate, 6.12.2026): cine are doar linkul unui dashboard îl vede, dar nu-i
// poate schimba rolurile coloanelor; doar cheia de la upload poate. Rutele HTTP reale, stocare în memorie.
// Rulare:  npx tsx scripts/validate-edit-key.ts
import { createApp } from "../backend/app.ts";
import { memoryStore } from "../backend/db.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("OK:", msg);
}

const store = memoryStore();
const app = createApp({ store, readStatic: async () => null });
const csv = "Nr comanda,Data,Client,Produs,Cantitate,Pret unitar,Valuta,Status\n" +
  "CMD-1,01.03.2026,Solaris Energy,Laptop,1,100,RON,Livrata\n" +
  "CMD-2,02.03.2026,Med Expert,Mouse,2,50,RON,Livrata\n";

const up = await app.request("/api/upload", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ filename: "t.csv", text: csv }),
});
const { id, editKey } = await up.json() as { id: string; editKey: string };
assert(up.status === 200 && /^[0-9a-f]{32}$/.test(editKey), "upload-ul întoarce o cheie de editare (32 hex)");

const view = await (await app.request(`/api/view?id=${id}`)).json() as Record<string, unknown>;
assert(!("editKey" in view) && !JSON.stringify(view).includes(editKey), "linkul (/api/view) nu trimite cheia");
const roleOf = async (i: number) => ((await (await app.request(`/api/view?id=${id}`)).json()) as { analysis: { columns: { index: number; role: string }[] } }).analysis.columns.find((c) => c.index === i)?.role;
const before = await roleOf(2);

const setRoles = (key: string | null) => app.request(`/api/set-roles?id=${id}`, {
  method: "POST",
  headers: { "content-type": "application/json", ...(key === null ? {} : { "x-edit-key": key }) },
  body: JSON.stringify({ overrides: { 2: "ignore" } }),
});
const noKey = await setRoles(null);
assert(noKey.status === 403, `fără cheie => 403 (got ${noKey.status})`);
assert(((await noKey.json()) as { error: string }).error.includes("doar cine a urcat"), "mesajul spune cine poate schimba rolurile");
assert((await setRoles("0".repeat(32))).status === 403, "cu o cheie greșită => 403");
assert(await roleOf(2) === before, `rolul coloanei a rămas „${before}” după încercările fără cheie`);

const ok = await setRoles(editKey);
assert(ok.status === 200, `cu cheia de la upload => 200 (got ${ok.status})`);
assert(await roleOf(2) === "ignore", "rolul s-a schimbat în „ignore”");

// un dashboard urcat înainte de cheie (fără editKey în stocare): nimeni nu-i mai poate schimba rolurile
const oldId = await store.save("vechi.csv", csv, undefined as unknown as string);
const old = await app.request(`/api/set-roles?id=${oldId}`, {
  method: "POST", headers: { "content-type": "application/json", "x-edit-key": editKey }, body: JSON.stringify({ overrides: { 2: "ignore" } }),
});
assert(old.status === 403, `dashboard fără cheie salvată => 403, chiar și cu cheia altui fișier (got ${old.status})`);
console.log("\nToate verificările au trecut.");
