// Claritate — interfața. Vanilla JS, fără build.
// Tot textul care vine din CSV intră în pagină prin textContent (niciodată innerHTML).
"use strict";

(() => {
  // ------------------------------------------------------------------ utilitare
  const $ = (sel, root = document) => root.querySelector(sel);
  const NS = "http://www.w3.org/2000/svg";

  /** el("div", { class: "x", onclick: fn }, [copii…]) — text sigur prin textContent. */
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "html") node.innerHTML = v; // folosit DOAR cu SVG-uri statice din acest fișier
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      // prin CSSOM, nu setAttribute("style"): CSP-ul (style-src 'self') blochează atributele style, nu și CSSOM
      else if (k === "style") node.style.cssText = v;
      else node.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of [].concat(children)) {
      if (c === null || c === undefined || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    for (const c of [].concat(children)) if (c) node.append(c);
    return node;
  }
  const svgText = (x, y, str, cls, anchor = "start") => { const t = svg("text", { x, y, class: cls, "text-anchor": anchor }); t.textContent = str; return t; };

  const nf2 = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf0 = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });
  const pf = new Intl.NumberFormat("ro-RO", { style: "percent", maximumFractionDigits: 1 });
  // „1 comandă”, „5 comenzi”, „20 de comenzi” (în română, „de” după numere care se termină în 00 sau 20–99)
  const nComenzi = (n) => { const r = Math.abs(n) % 100; return `${nf0.format(n)} ${n === 1 ? "comandă" : (r === 0 && n !== 0) || r >= 20 ? "de comenzi" : "comenzi"}`; };
  const money = (v, cur) => `${cur ? cur + " " : ""}${nf2.format(v)}`;
  const compact = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return `${(v / 1e6).toLocaleString("ro-RO", { maximumFractionDigits: 1 })} mil.`;
    if (a >= 1e3) return `${(v / 1e3).toLocaleString("ro-RO", { maximumFractionDigits: a >= 1e4 ? 0 : 1 })}k`;
    return nf0.format(v);
  };
  const MONTHS = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
  const MONTHS_SHORT = ["ian.", "feb.", "mar.", "apr.", "mai", "iun.", "iul.", "aug.", "sep.", "oct.", "nov.", "dec."];
  const monthLong = (m) => `${MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
  const monthShort = (m) => MONTHS_SHORT[+m.slice(5, 7) - 1];
  const dateRo = (d) => d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "—";
  const curLabel = (c) => c || "fără monedă";

  const ICON = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    rows: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/></svg>',
    sum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    merge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v6a6 6 0 0 0 6 6h6M15 12l3 3-3 3M6 21v-3"/></svg>',
    num: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.7 9.7 0 0 1 12 5c5 0 9 4.5 10 7a12.8 12.8 0 0 1-3.2 4.2M6.2 6.3C4.3 7.6 2.8 9.6 2 12c1 2.5 5 7 10 7 1.6 0 3.1-.4 4.4-1.1"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10M17 9v8H9"/></svg>',
  };
  const iconBadge = (name) => el("span", { class: "icon-badge", "aria-hidden": "true", html: ICON[name] });

  const STATUS_COLOR = { "Livrată": "var(--st-livrata)", "În curs": "var(--st-curs)", "Retur": "var(--st-retur)", "Anulată": "var(--st-anulata)" };
  const STATUS_ORDER = ["Livrată", "În curs", "Retur", "Anulată"];
  const statusColor = (s) => STATUS_COLOR[s] || "var(--series-muted)";

  // ------------------------------------------------------------------ tooltip
  const tip = $("#tooltip");
  function showTip(evt, value, label) {
    tip.replaceChildren(el("div", { class: "tt-value", text: value }), el("div", { class: "tt-label", text: label }));
    const r = evt.target.getBoundingClientRect ? evt.target.getBoundingClientRect() : null;
    const x = evt.clientX ?? (r ? r.left + r.width / 2 : 0);
    const y = evt.clientY ?? (r ? r.top : 0);
    tip.classList.add("show");
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8)}px`;
    tip.style.top = `${Math.max(8, y - h - 12)}px`;
  }
  const hideTip = () => tip.classList.remove("show");
  window.addEventListener("scroll", hideTip, { passive: true });

  // ------------------------------------------------------------------ stare
  const state = { id: null, analysis: null, currency: null, tab: "summary", roles: {}, pivot: null, filters: { from: null, to: null, status: null, cats: {} } };

  const TABS = [
    { id: "summary", label: "Sumar general" },
    { id: "delivered", label: "Venit livrat" },
    { id: "lost", label: "Venit pierdut" },
    { id: "months", label: "Cea mai bună / slabă lună" },
    { id: "top", label: "Top clienți și produse" },
    { id: "health", label: "Starea comenzilor" },
    { id: "pivot", label: "Tabel pivot" },
  ];

  // ------------------------------------------------------------------ API
  async function api(url, opts = {}) {
    const res = await fetch(url, opts);
    let data = null;
    try { data = await res.json(); } catch { /* răspuns ne-JSON */ }
    if (!res.ok) throw new Error((data && data.error) || `Eroare ${res.status}. Încearcă din nou.`);
    return data;
  }
  // Alegerile omului pleacă în corpul cererii, nu în adresă (adresele ajung în logurile serverului).
  const postJson = (url, body) => api(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  // ------------------------------------------------------------------ personalizare (doar în acest browser)
  // Ce corectează sau ascunde cineva rămâne la el, pe dispozitivul lui. Pe server nu se salvează nimic:
  // alegerile vin cu fiecare cerere, ca serverul să calculeze pe ele. Același link, deschis de altcineva,
  // arată dashboard-ul neschimbat.
  const memoryPrefs = {};   // rezervă, când browserul nu permite stocarea
  const prefs = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        if (v !== null) { const x = JSON.parse(v); if (x !== null && typeof x === typeof fallback && Array.isArray(x) === Array.isArray(fallback)) return x; }
      } catch { /* stocare blocată sau valoare stricată: valoarea implicită */ }
      return key in memoryPrefs ? memoryPrefs[key] : fallback;
    },
    set(key, value) {
      memoryPrefs[key] = value;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* fără stocare: ține până la reîncărcare */ }
    },
    remove(key) {
      delete memoryPrefs[key];
      try { localStorage.removeItem(key); } catch { /* */ }
    },
  };
  const rolesKey = (id) => `claritate-roles:${id}`;          // rolurile corectate, pe fiecare fișier
  const hiddenColsKey = (id) => `claritate-hidden-cols:${id}`; // coloanele ascunse, pe fiecare fișier
  const excludeKey = (id) => `claritate-exclude:${id}`;      // rândurile scoase dintr-un ID duplicat, pe fiecare fișier
  const myRoles = (id) => prefs.get(rolesKey(id), {});
  const myHiddenCols = (id) => prefs.get(hiddenColsKey(id), []);
  const myExcluded = (id) => prefs.get(excludeKey(id), []);
  /** „8”, „8 și 51”, „8, 12 și 51” */
  const andList = (xs) => xs.length > 1 ? `${xs.slice(0, -1).join(", ")} și ${xs[xs.length - 1]}` : xs.join("");
  const hiddenTabs = () => prefs.get("claritate-hidden-tabs", []);     // pe toate fișierele
  const hiddenCards = () => prefs.get("claritate-hidden-cards", []);   // pe toate fișierele
  // Filtrele nu se salvează nicăieri: la redeschidere pornești de la tot fișierul, ca să nu uiți că ai filtrat.
  const NO_FILTERS = () => ({ from: null, to: null, status: null, cats: {} });
  /** Ce pleacă la server odată cu o cerere, ca să calculeze pe alegerile omului. */
  const myDash = () => prefs.get("claritate-view", {});   // indicatorul, topul, ordinea: pe tot dispozitivul
  const viewFor = (id) => ({ roles: myRoles(id), hide: myHiddenCols(id), exclude: myExcluded(id), ...myDash(), ...(id === state.id ? { filters: state.filters } : {}) });

  const statusLine = $("#uploadStatus");
  function setStatus(text, kind) {
    statusLine.className = "status-line" + (kind === "error" ? " error" : "");
    statusLine.replaceChildren();
    if (kind === "loading") statusLine.append(el("span", { class: "loading" }, [el("span", { class: "spinner", "aria-hidden": "true" }), text]));
    else if (text) statusLine.append(text);
  }

  async function uploadFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setStatus("Fișierul e prea mare (maxim 5 MB).", "error");
    setStatus(`Citesc „${file.name}”…`, "loading");
    const form = new FormData();
    form.append("file", file);
    try { show(await api("/api/upload", { method: "POST", body: form }), true); }
    catch (e) { setStatus(e.message, "error"); }
  }

  async function uploadExample(name) {
    setStatus("Încarc exemplul…", "loading");
    try {
      show(await api("/api/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ example: name }) }), true);
    } catch (e) { setStatus(e.message, "error"); }
  }

  async function compareDemo() {
    setStatus("Încarc cele două exemple…", "loading");
    try {
      const up = (f) => api("/api/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ example: f }) });
      const [a, b] = await Promise.all([up("vanzari_2025.csv"), up("vanzari_2026.csv")]);
      state.id = a.id; state.analysis = a.analysis; // „Înapoi la dashboard” duce la 2025
      setStatus("");
      await loadCompare(a.id, b.id, true);
    } catch (e) { setStatus(e.message, "error"); }
  }

  async function loadById(id) {
    viewSeq++;   // un răspuns încă pe drum pentru fișierul de dinainte nu se mai desenează
    setStatus("Deschid dashboard-ul…", "loading");
    try { show(await postJson(`/api/view?id=${encodeURIComponent(id)}`, { view: viewFor(id) }), false); }
    catch (e) { setStatus(e.message, "error"); history.replaceState(null, "", "/"); }
  }

  /** Pune focusul înapoi pe controlul cu același id (redesenat între timp) sau pe primul dintre `fallback`. */
  function restoreFocus(id, fallback = []) {
    for (const x of [id, ...fallback]) {
      const node = x && (x.startsWith("#") || x.startsWith("[") ? document.querySelector(x) : document.getElementById(x));
      if (node) { node.focus({ preventScroll: true }); return; }
    }
  }
  let viewSeq = 0;   // numai răspunsul la ultima cerere se desenează (două alegeri rapide pot sosi invers)
  let filtersOpen = false;   // panoul „Filtre și afișare”: închis la început, rămâne cum l-a lăsat omul (nesalvat)

  /** Recalculează dashboard-ul pe alegerile de acum, fără să sară la începutul paginii.
   *  Focusul rămâne pe controlul folosit (redesenat), ca la tastatură să nu pornești iar de sus. */
  async function refreshView(opts = {}) {
    const wasOpen = $("#structureCard").open, y = window.scrollY;
    const focusId = document.activeElement && document.activeElement.id;
    const seq = ++viewSeq, id = state.id;
    try {
      const data = await postJson(`/api/view?id=${encodeURIComponent(id)}`, { view: viewFor(id) });
      if (seq !== viewSeq || data.id !== state.id) return;   // între timp: altă alegere sau alt fișier
      show(data, false, { stay: true });
      $("#structureCard").open = wasOpen;
      window.scrollTo({ top: y, behavior: "instant" });
      // un răspuns la o întrebare, calculat înainte de schimbare, nu mai e pe datele de acum
      const ans = $("#answer");
      if (ans.querySelector(".answer-plan")) ans.replaceChildren(el("p", { class: "note-line", text: "Ai schimbat filtrele sau alegerile, deci răspunsul de dinainte nu mai e pe datele de acum. Întreabă din nou." }));
      restoreFocus(focusId, opts.focus || []);
    } catch (e) { if (seq === viewSeq) alertInline($("#structure"), e.message); }
  }

  function show(data, push, opts = {}) {
    if (state.id !== data.id) { state.pivot = null; state.filters = NO_FILTERS(); } // pivotul și filtrele țin de fișier
    state.id = data.id;
    state.analysis = data.analysis;
    // filtrele cu care a calculat serverul (cele nevalide pentru acest fișier sunt scoase)
    if (data.analysis.view) state.filters = { ...NO_FILTERS(), ...data.analysis.view.filters };
    const curs = data.analysis.dashboards.summary.currencies.map((c) => c.currency);
    // fără comenzi rămase (filtre), moneda aleasă se păstrează pentru când revin
    if (curs.length && !curs.includes(state.currency)) state.currency = curs[0];
    if (state.currency === null) state.currency = "";
    if (push) history.pushState({ id: data.id }, "", `/d/${data.id}`);
    setStatus("");
    $("#start").hidden = true;
    $("#compare").hidden = true;
    $("#app").hidden = false;
    $("#newFileTop").hidden = false;
    renderAll();
    if (opts.stay) return;
    window.scrollTo({ top: 0 });
    $("#fileTitle").focus?.();
  }

  function resetToStart() {
    state.id = null; state.analysis = null;
    history.pushState(null, "", "/");
    $("#app").hidden = true; $("#compare").hidden = true; $("#start").hidden = false; $("#newFileTop").hidden = true;
    $("#fileInput").value = "";
    $("#answer").replaceChildren();
    window.scrollTo({ top: 0 });
  }

  // ------------------------------------------------------------------ randare
  function renderAll() {
    const a = state.analysis;
    const s = a.dashboards.summary;
    // Numele lungi de fișier se rup după „_”, „-” sau „.”, nu în mijlocul extensiei.
    $("#fileTitle").replaceChildren(...a.meta.filename.split(/(?<=[_.\-])/).flatMap((part, i) => i ? [document.createElement("wbr"), part] : [part]));
    $("#fileTitle").setAttribute("tabindex", "-1");
    const period = s.period ? ` · ${dateRo(s.period.from)} – ${dateRo(s.period.to)}` : "";
    const nEx = ((a.view || {}).excluded || []).length;   // rânduri scoase de om dintr-un ID duplicat
    $("#fileMeta").textContent = `${nf0.format(a.meta.rows)} ${a.meta.rows === 1 ? "rând valid" : "rânduri valide"}${nEx ? ` (${nEx === 1 ? "unul scos" : `${nEx} scoase`} de tine)` : ""} · ${a.meta.columns} coloane${period}`;
    renderStructure();
    renderCleaning();
    renderCurrencies();
    renderTabs();
    renderFilters();
    renderPanel();
    renderPersonalize();
    renderSuggestions();
  }

  const ROLE_OPTIONS = [
    ["id", "ID / nr. comandă"], ["date", "Dată"], ["category", "Categorie (client, produs…)"], ["status", "Status"],
    ["quantity", "Cantitate"], ["unit_price", "Preț unitar"], ["amount", "Valoare / sumă"], ["currency", "Monedă"],
    ["number", "Alt număr"], ["text", "Text liber"], ["ignore", "Ignoră coloana"],
  ];

  function renderStructure() {
    const a = state.analysis;
    const m = a.meta;
    $("#structureSub").textContent = `${m.columns} coloane · antet pe linia ${m.headerLine} · separator „${m.delimiter}” · valoare = ${m.valueFormula}`;
    const box = $("#structure");
    box.replaceChildren();
    if (m.preamble.length) {
      box.append(el("p", { class: "note-line" }, [`Am sărit peste ${m.preamble.length} ${m.preamble.length === 1 ? "rând" : "rânduri"} de text de deasupra tabelului: `, el("em", { text: m.preamble.slice(0, 2).join(" · ") })]));
    }
    const tbody = el("tbody");
    const hiddenCols = new Set(myHiddenCols(state.id));
    for (const c of a.columns) {
      const shown = c.roleShown || c.role;   // o categorie ascunsă e ignorată în calcul, dar își păstrează rolul în listă
      const isHidden = hiddenCols.has(c.index);
      const sel = el("select", { id: `role-${c.index}`, "aria-label": `Rolul coloanei ${c.name}`, onchange: (e) => changeRole(c.index, e.target.value) },
        ROLE_OPTIONS.map(([v, l]) => el("option", { value: v, selected: v === shown }, l)));
      tbody.append(el("tr", { class: isHidden ? "is-hidden" : "" }, [
        el("td", {}, [el("div", { class: "col-name", text: c.name }), el("div", { class: "samples", text: c.samples.slice(0, 3).join(" · ") })]),
        el("td", {}, sel),
        el("td", {}, el("span", { class: "by-tag" + (c.detectedBy === "manual" ? " manual" : ""), text: c.detectedBy === "manual" ? "ales de tine" : `după ${c.detectedBy}` })),
        el("td", {}, el("button", {
          type: "button", class: "btn-chip", id: `colhide-${c.index}`, "aria-pressed": String(isHidden),
          "aria-label": `${isHidden ? "Arată" : "Ascunde"} coloana ${c.name}`, onclick: () => toggleColumn(c.index),
        }, isHidden ? "Arată" : "Ascunde")),
      ]));
    }
    box.append(el("table", { class: "roles" }, [
      el("thead", {}, el("tr", {}, [el("th", { text: "Coloană" }), el("th", { text: "Rol" }), el("th", { text: "Detectat" }), el("th", { text: "Afișare" })])),
      tbody,
    ]));
    box.append(el("p", { class: "note-line", text: "Dacă un rol e greșit, schimbă-l și dashboard-urile se recalculează imediat. Ce corectezi sau ascunzi aici se vede doar la tine, în acest browser: cine deschide linkul vede fișierul cum l-a înțeles aplicația." }));
    const hiddenUsed = a.columns.filter((c) => hiddenCols.has(c.index) && (c.roleShown || c.role) !== "category" && (c.roleShown || c.role) !== "ignore");
    if (hiddenUsed.length) {
      box.append(el("p", { class: "note-line", text: `${hiddenUsed.map((c) => `„${c.name}”`).join(", ")} ${hiddenUsed.length === 1 ? "e folosită" : "sunt folosite"} în calcule (dată, sumă, monedă, status…), deci ${hiddenUsed.length === 1 ? "rămâne" : "rămân"} în calcule; ascunsă înseamnă că nu mai apare în tabelele de comenzi.` }));
    }
    if (Object.keys(myRoles(state.id)).length || hiddenCols.size) {
      box.append(el("button", { type: "button", class: "btn-link", text: "Revino la ce a detectat aplicația", onclick: resetMyColumns }));
    }
  }

  function changeRole(index, role) {
    prefs.set(rolesKey(state.id), { ...myRoles(state.id), [index]: role });
    refreshView();
  }

  function toggleColumn(index) {
    const set = new Set(myHiddenCols(state.id));
    set.has(index) ? set.delete(index) : set.add(index);
    prefs.set(hiddenColsKey(state.id), [...set]);
    refreshView();
  }

  function resetMyColumns() {
    prefs.remove(rolesKey(state.id));
    prefs.remove(hiddenColsKey(state.id));
    refreshView({ focus: ["#structure select"] });
  }

  /** Numele coloanelor pe care omul le-a ascuns: nu apar în tabelele de comenzi. */
  const hiddenColumnNames = () => new Set((state.analysis?.columns || []).filter((c) => c.hidden).map((c) => c.name));

  function renderCleaning() {
    const r = state.analysis.report;
    const removedTotal = r.empty + r.totals + r.duplicates;
    $("#cleanSub").textContent = `Din ${nf0.format(r.linesAfterHeader)} rânduri sub antet au rămas ${nf0.format(r.kept)}.`;
    const items = [];
    const li = (icon, n, text) => el("li", {}, [iconBadge(icon), el("span", {}, [el("span", { class: "n", text: nf0.format(n) }), " ", text])]);
    if (r.empty) items.push(li("empty", r.empty, r.empty === 1 ? "rând gol eliminat" : "rânduri goale eliminate"));
    if (r.totals) items.push(li("sum", r.totals, r.totals === 1 ? "rând de total eliminat (nu e o comandă și ar dubla sumele)" : "rânduri de total eliminate (nu sunt comenzi și ar dubla sumele)"));
    if (r.duplicates) items.push(li("copy", r.duplicates, r.duplicates === 1 ? "comandă duplicată eliminată (identică cu alta)" : "comenzi duplicate eliminate (identice cu altele)"));
    const merged = r.mergedVariants.reduce((n, v) => n + v.variants.length - 1, 0);
    if (merged) {
      const ex = r.mergedVariants.find((v) => v.variants.length > 1);
      items.push(li("merge", merged, `scrieri diferite ale aceluiași nume unificate (ex. „${ex.variants.slice(1, 3).join("”, „")}” → „${ex.canonical}”)`));
    }
    const statusRaw = r.statusVariants.length;
    if (statusRaw > 4) items.push(li("merge", statusRaw, `variante de status aduse la ${new Set(r.statusVariants.map((s) => s.normalized)).size} (Livrată, Retur, Anulată, În curs)`));
    if (r.repairedNumbers) items.push(li("num", r.repairedNumbers, "sume/prețuri citite din format text (ex. „1.841,86”)"));
    if (!items.length) items.push(li("check", 0, "probleme găsite — fișierul era deja curat"));
    const box = $("#cleaning");
    // rândurile ID-urilor duplicate rămân deschise sau închise cum le-a lăsat omul, după o recalculare
    const openState = {
      open: new Set([...box.querySelectorAll("details.check-rows[open]")].map((d) => d.dataset.id)),
      closed: new Set([...box.querySelectorAll("details.check-rows:not([open])")].map((d) => d.dataset.id)),
    };
    box.replaceChildren(el("ul", { class: "clean-list" }, items));

    // ID-urile duplicate cu conținut diferit: rândurile, ce diferă și alegerea omului (conflictBox)
    r.conflicts.forEach((c, i) => box.append(conflictBox(c, i, openState, r.conflicts.length)));
    const warns = [];
    if (r.noValue) warns.push(`${r.noValue} ${r.noValue === 1 ? "rând nu are" : "rânduri nu au"} o valoare numerică. Au rămas în numărători, dar nu intră în sume.`);
    if (r.invalidDates) warns.push(`${r.invalidDates} ${r.invalidDates === 1 ? "dată nu a putut fi citită" : "date nu au putut fi citite"}. Rândurile rămân, dar nu apar în graficele pe lună.`);
    if (r.unknownStatuses.length) warns.push(`Statusuri pe care nu le-am recunoscut, păstrate ca atare: ${r.unknownStatuses.slice(0, 5).join(", ")}.`);
    if (r.noIdColumn) warns.push("Fișierul nu are o coloană de ID, deci duplicatele nu pot fi verificate.");
    for (const w of warns) box.append(el("div", { class: "warn-box" }, [el("span", { html: ICON.warn, "aria-hidden": "true" }), el("span", { text: w })]));
    // secțiunea pornește închisă: avertismentele se văd în rezumat, ca să nu treacă neobservate
    const nWarn = r.conflicts.length + warns.length;
    if (nWarn) $("#cleanSub").textContent += ` ${nWarn === 1 ? "Un avertisment" : `${nWarn} avertismente`}: deschide pentru detalii.`;
    const nEx = ((state.analysis.view || {}).excluded || []).length;
    if (nEx) $("#cleanSub").textContent += ` Ai scos ${nEx === 1 ? "un rând" : `${nEx} rânduri`} din calcul (doar în acest browser).`;
    if (removedTotal && r.removed.length) {
      box.append(el("details", { class: "table-view" }, [
        el("summary", { text: "Vezi rândurile eliminate" }),
        tableView(["Linia", "Motiv", "Conținut"], r.removed.map((x) => [x.line, x.reason, x.preview]), [0]),
      ]));
    }
  }

  /** Un ID duplicat cu conținut diferit, ca omul să-l poată verifica fără să deschidă fișierul.
   *  De sus în jos (ordinea aleasă cu agentul-analist, 8.12): titlul, o propoziție, recomandarea,
   *  tabelul cu rândurile exact ca în fișier și decizia pe fiecare rând (bifa „Intră în calcul”, la
   *  începutul rândului, ca să se vadă și când tabelul se derulează), apoi rezumatul. Doar în acest browser. */
  function conflictBox(c, i, openState, total) {
    const a = state.analysis;
    const excluded = c.lines.filter((l) => ((a.view || {}).excluded || []).includes(l));
    const cols = a.columns.filter((col) => !col.hidden);   // coloanele ascunse de om lipsesc și aici
    const rows = c.rows || [];
    const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
    const differs = rows.length > 1 ? cols.filter((col) => new Set(rows.map((x) => norm(x.raw[col.index]))).size > 1) : [];
    const custCol = cols.find((col) => col.name === a.meta.customerColumn);
    const idCol = cols.find((col) => col.role === "id");   // numărul dublat: de aici vine semnalarea
    const cellClass = (col) => col === idCol ? "same" : differs.includes(col) ? "diff" : "";
    const exText = andList(excluded.map(String));
    const sub = `Apare pe ${c.lines.length} rânduri cu conținut diferit (liniile ${andList(c.lines.map(String))}).`;
    // recomandarea, scurtă: multe diferențe (sau alt client) = comenzi diferite cu același număr; puține = aceeași comandă, modificată
    let hint = null;
    if (differs.length) {
      const many = differs.length >= 3 || (custCol && differs.includes(custCol));
      hint = many
        ? `Diferă la ${differs.length >= 3 ? `${differs.length} din ${cols.length} coloane` : andList(differs.map((col) => `„${col.name}”`))}: par ${rows.length === 2 ? "două comenzi diferite" : "comenzi diferite"} cu același număr, deci le poți păstra pe toate.`
        : `Diferă doar la ${andList(differs.map((col) => `„${col.name}”`))}: pare aceeași comandă, scrisă de mai multe ori cu o modificare. Probabil un rând e în plus: debifează-l pe cel greșit.`;
    }
    const readOf = (x) => [a.meta.hasStatus ? (x.status || "fără status") : null, x.value === null ? "fără valoare" : money(x.value, x.currency), x.date ? dateRo(x.date) : null].filter(Boolean).join(" · ");
    const counted = rows.filter((x) => !excluded.includes(x.line));
    // rândurile: deschise la început când sunt puține ID-uri (de obicei unul); apoi cum le-a lăsat omul
    const isOpen = openState.open.has(c.id) || (!openState.closed.has(c.id) && total <= 3);
    const chev = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    const table = rows.length ? el("details", { class: "check-rows", "data-id": c.id, open: isOpen }, [
      el("summary", {}, [
        el("span", { html: chev, class: "chev-wrap" }),
        el("span", { class: "when-closed", text: `Arată ${rows.length === 2 ? "cele două rânduri" : `cele ${rows.length} rânduri`} din fișier` }),
        el("span", { class: "when-open", text: "Ascunde rândurile" }),
      ]),
      // legenda, deasupra tabelului: cald = numărul dublat (același pe toate rândurile), violet = ce diferă
      el("p", { class: "check-legend" }, [
        idCol ? el("span", { class: "legend-item" }, [el("span", { class: "swatch same", "aria-hidden": "true" }), `același pe toate rândurile („${idCol.name}”): de aici vine semnalarea`]) : null,
        differs.length ? el("span", { class: "legend-item" }, [el("span", { class: "swatch diff", "aria-hidden": "true" }), "diferă între rânduri"]) : null,
      ]),
      el("div", { class: "table-scroll" }, el("table", { class: "data" }, [
        el("thead", {}, el("tr", {}, [
          el("th", { class: "count-col", scope: "col", text: "Intră în calcul" }),
          el("th", { class: "num", scope: "col", text: "Linia" }),
          // „același” scris și în antet, ca înțelesul să nu stea doar în culoare
          ...cols.map((col) => el("th", { class: cellClass(col), scope: "col" }, [col.name, col === idCol ? el("span", { class: "th-tag", text: "același" }) : null])),
          el("th", { scope: "col", text: "Cum le-a citit aplicația" }),
        ])),
        el("tbody", {}, rows.map((x) => {
          const on = !excluded.includes(x.line);
          const last = on && counted.length === 1;   // ultimul rând bifat nu se poate debifa
          return el("tr", { class: on ? "" : "is-excluded" }, [
            el("td", { class: "count-col" }, el("input", {
              type: "checkbox", id: `cx-${i}-${x.line}`, checked: on, disabled: last,
              "aria-label": `Linia ${x.line} intră în calcul`, "aria-describedby": `cx-${i}-sum`,
              title: last ? "Cel puțin un rând trebuie să rămână" : null,
              onchange: (e) => setLineCounted(c, x.line, e.target.checked),
            })),
            el("td", { class: "num", text: String(x.line) }),
            ...cols.map((col) => el("td", { class: cellClass(col), text: x.raw[col.index] ?? "" })),
            el("td", { text: readOf(x) + (on ? "" : " · scos din calcul") }),
          ]);
        })),
      ])),
      el("p", { class: "note-line small", text: "Valorile sunt exact cum sunt în fișier (linia = rândul din fișier)." }),
    ]) : null;
    // rezumatul, sub tabel (se vede și cu rândurile ascunse): câte se numără, ce e scos, cum le pui la loc
    const summary = rows.length > 1 ? el("div", { class: "check-summary" }, [
      el("p", { id: `cx-${i}-sum`, class: "check-count", "aria-live": "polite" }, excluded.length
        ? [el("strong", { text: `Se numără ${counted.length} din ${rows.length} rânduri` }), `: ${excluded.length === 1 ? "linia" : "liniile"} ${exText} ${excluded.length === 1 ? "e scoasă" : "sunt scoase"} din calcul.${counted.length === 1 ? " Cel puțin un rând trebuie să rămână." : ""}`]
        : [el("strong", { text: `Se numără ${rows.length} din ${rows.length} rânduri` }), ". Debifează un rând ca să-l scoți din calcul."]),
      excluded.length ? el("button", { type: "button", id: `cx-${i}-all`, class: "btn-link", text: "Bifează la loc toate", onclick: () => setLineCounted(c, null, true) }) : null,
      el("p", { class: "note-line small", text: "Se ține minte doar în acest browser. Cine deschide linkul vede tot fișierul." }),
    ]) : null;
    // o casetă de verificat, nu o eroare: card neutru, cu o etichetă „De verificat” (sau ce s-a scos)
    return el("section", { class: "check-card", id: `conflict-${i}`, tabindex: "-1", "aria-labelledby": `conflict-${i}-t` }, [
      el("div", { class: "check-head" }, [
        iconBadge("copy"),
        el("div", { class: "check-title" }, [
          el("h3", { id: `conflict-${i}-t`, text: `Număr de comandă dublat: ${c.id}` }),
          el("p", { class: "sub flush", text: sub }),
        ]),
        el("span", { class: `pill ${excluded.length ? "good" : "warn"}`, text: !excluded.length ? "De verificat" : excluded.length === 1 ? `Linia ${exText} scoasă din calcul` : `Liniile ${exText} scoase din calcul` }),
      ]),
      hint ? el("p", { class: "check-hint" }, [el("span", { html: ICON.info, "aria-hidden": "true" }), el("span", { text: hint })]) : null,
      table,
      summary,
    ]);
  }

  /** Bifa „Intră în calcul”: counted=false scoate linia, true o pune la loc; line=null = toate la loc.
   *  Măcar un rând al aceluiași ID rămâne (și serverul verifică asta). */
  function setLineCounted(c, line, counted) {
    const id = state.id;
    const mine = myExcluded(id);
    let here = line === null ? [] : mine.filter((l) => c.lines.includes(l) && l !== line).concat(counted ? [] : [line]);
    if (here.length >= c.lines.length) here = here.slice(0, c.lines.length - 1);
    const next = [...mine.filter((l) => !c.lines.includes(l)), ...here];
    if (next.length) prefs.set(excludeKey(id), next); else prefs.remove(excludeKey(id));
    // focusul rămâne pe bifa folosită (același id după redesenare); după „Bifează la loc toate”
    // (butonul dispare), trece pe prima bifă a casetei
    refreshView({ focus: [`#conflict-${state.analysis.report.conflicts.indexOf(c)} input[type=checkbox]`] });
  }

  /** Din avertismentul de la „Top clienți”: deschide „Ce am curățat” la primul ID duplicat. */
  function showConflicts(id) {
    const i = Math.max(0, state.analysis.report.conflicts.findIndex((c) => c.id === id));
    $("#cleanCard").open = true;
    const target = document.getElementById(`conflict-${i}`);
    if (!target) return;
    const rows = target.querySelector("details.check-rows");
    if (rows) rows.open = true;
    target.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
  }

  function renderCurrencies() {
    const curs = state.analysis.dashboards.summary.currencies.map((c) => c.currency);
    const box = $("#currencyControls");
    box.hidden = curs.length < 2;
    $("#currencySeg").replaceChildren(...curs.map((c) => el("button", {
      type: "button", "aria-pressed": String(c === state.currency),
      onclick: () => { state.currency = c; renderCurrencies(); renderPanel(); },
    }, curLabel(c))));
  }

  /** Taburile pe care omul nu le-a ascuns (măcar unul rămâne mereu). */
  function visibleTabs() {
    const h = new Set(hiddenTabs());
    const list = TABS.filter((t) => !h.has(t.id));
    return list.length ? list : TABS;
  }

  function renderTabs() {
    const tabs = $("#tabs");
    const list = visibleTabs();
    if (!list.some((t) => t.id === state.tab)) state.tab = list[0].id;
    tabs.replaceChildren(...list.map((t, i) => el("button", {
      class: "tab", role: "tab", id: `tab-${t.id}`, type: "button",
      "aria-selected": String(t.id === state.tab), "aria-controls": "panel", tabindex: t.id === state.tab ? "0" : "-1",
      onclick: () => selectTab(t.id),
      onkeydown: (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const next = list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length];
        selectTab(next.id); $(`#tab-${next.id}`).focus();
      },
    }, [el("span", { class: "num", text: String(i + 1), "aria-hidden": "true" }), t.label])));
    $("#panel").setAttribute("aria-labelledby", `tab-${state.tab}`);
  }
  function selectTab(id) { state.tab = id; renderTabs(); renderPanel(); }

  // Cardurile care se pot ascunde, pe dashboard (id → nume, pentru lista din „Personalizează”).
  const CARDS = {
    summary: { "summary.status": "Comenzi pe status", "summary.contents": "Ce conține fișierul" },
    delivered: { "delivered.monthly": "Evoluție pe luni", "delivered.topProducts": "Top după produs" },
    lost: { "lost.split": "Retur vs. anulare", "lost.topCustomers": "Cele mai mari pierderi" },
    months: { "months.chart": "Graficul lunilor" },
    top: { "top.customers": "Top după client", "top.products": "Top după produs" },
    health: { "health.count": "Comenzi pe status", "health.value": "Valoare pe status" },
  };
  const tabOfCard = (id) => TABS.find((t) => id.startsWith(t.id + "."))?.label ?? "";

  function setCardHidden(id, hidden) {
    const set = new Set(hiddenCards());
    hidden ? set.add(id) : set.delete(id);
    prefs.set("claritate-hidden-cards", [...set]);
    renderPanel(); renderPersonalize();
    if (hidden) restoreFocus("hiddenNoteBtn", ["#panel .panel-head h2"]);
    else restoreFocus(null, ["#personalizePanel .hidden-cards button", "pc-hidden-h"]);
  }

  function setTabHidden(id, hidden) {
    const set = new Set(hiddenTabs());
    hidden ? set.add(id) : set.delete(id);
    if (TABS.every((t) => set.has(t.id))) return;   // măcar un dashboard rămâne
    prefs.set("claritate-hidden-tabs", [...set]);
    renderTabs(); renderPanel(); renderPersonalize();
    restoreFocus(`pt-${id}`);   // bifa redesenată
  }

  function showAllTabsAndCards() {
    prefs.remove("claritate-hidden-tabs");
    prefs.remove("claritate-hidden-cards");
    renderTabs(); renderPanel(); renderPersonalize();
    restoreFocus(`pt-${TABS[0].id}`);
  }

  function renderPanel() {
    hideTip();
    const panel = $("#panel");
    panel.replaceChildren();
    const v = state.analysis.view;
    if (v && v.active && v.orders === 0) {   // filtrele n-au lăsat nicio comandă
      panel.append(emptyState("Nicio comandă nu trece de filtrele alese. Schimbă sau șterge un filtru."));
      return;
    }
    const fn = { summary: pSummary, delivered: pDelivered, lost: pLost, months: pMonths, top: pTop, health: pHealth, pivot: pPivot }[state.tab];
    fn(panel, state.analysis.dashboards, state.currency);
    // cardurile ascunse din acest dashboard: spus sus, cu buton să le aduci înapoi
    const mine = Object.keys(CARDS[state.tab] || {}).filter((id) => hiddenCards().includes(id));
    if (mine.length) {
      const note = el("p", { class: "note-line hidden-note" }, [
        `${mine.length === 1 ? "Un card ascuns" : `${mine.length} carduri ascunse`} de tine în acest dashboard. `,
        el("button", { type: "button", class: "btn-link", id: "hiddenNoteBtn", text: mine.length === 1 ? "Arată-l" : "Arată-le", onclick: () => {
          prefs.set("claritate-hidden-cards", hiddenCards().filter((id) => !mine.includes(id)));
          renderPanel(); renderPersonalize();
          restoreFocus(null, ["#panel .panel-head h2"]);
        } }),
      ]);
      const headEl = panel.querySelector(".panel-head");
      headEl ? headEl.after(note) : panel.prepend(note);
    }
  }

  // ------------------------------------------------------------------ filtre
  // Perioadă, status și câte o valoare pe coloanele de categorie (client, produs…). Serverul filtrează
  // rândurile și recalculează tot: dashboard-uri, pivot, raport, întrebări. Nu se salvează.
  function setFilter(patch) {
    state.filters = { ...state.filters, ...patch, cats: { ...state.filters.cats, ...(patch.cats || {}) } };
    for (const [k, v] of Object.entries(state.filters.cats)) if (!v) delete state.filters.cats[k];
    refreshView();
  }

  function clearFilters() { state.filters = NO_FILTERS(); refreshView({ focus: ["f-from", "f-status", "f-cat-0", "v-measure"] }); }

  /** Indicatorul, topul și ordinea: ținute minte pe dispozitiv, aplicate pe toate dashboard-urile și pe pivot. */
  function setDash(patch) {
    prefs.set("claritate-view", { ...myDash(), ...patch });
    if (patch.measure && state.pivot) state.pivot = { ...state.pivot, measure: patch.measure };
    refreshView();
  }
  function resetDash() { prefs.remove("claritate-view"); if (state.pivot) state.pivot = { ...state.pivot, measure: "delivered" }; refreshView({ focus: ["v-measure"] }); }

  function filterText(f) {
    const parts = [];
    if (f.from && f.to) parts.push(f.from === f.to ? monthLong(f.from) : `${monthLong(f.from)} – ${monthLong(f.to)}`);
    else if (f.from) parts.push(`din ${monthLong(f.from)}`);
    else if (f.to) parts.push(`până în ${monthLong(f.to)}`);
    if (f.status) parts.push(`status ${f.status}`);
    for (const [col, val] of Object.entries(f.cats)) parts.push(`${col}: ${val}`);
    return parts.join(" · ");
  }

  function renderFilters() {
    const bar = $("#filterBar"), sum = $("#filterSummary"), toggle = $("#filterToggle");
    const v = state.analysis.view;
    if (!v) { bar.hidden = true; toggle.hidden = true; sum.replaceChildren(); sum.classList.add("is-empty"); return; }
    const f = state.filters, o = v.options;
    const pick = (id, label, value, options, allLabel, onChange) => {
      const sel = el("select", { id, onchange: (e) => onChange(e.target.value || null) }, [
        allLabel ? el("option", { value: "", text: allLabel }) : null,
        ...options.map(([val, text]) => el("option", { value: val, text })),
      ]);
      sel.value = value ?? "";
      return el("label", { class: "pv-field", for: id }, [el("span", { text: label }), sel]);
    };
    const fields = [];
    if (o.months.length > 1) {
      const months = o.months.map((m) => [m, monthLong(m)]);
      fields.push(pick("f-from", "De la", f.from, months, "prima lună", (x) => setFilter({ from: x })));
      fields.push(pick("f-to", "Până la", f.to, months, "ultima lună", (x) => setFilter({ to: x })));
    }
    if (o.statuses.length > 1) fields.push(pick("f-status", "Status", f.status, orderStatuses(o.statuses.map((s) => ({ status: s }))).map((s) => [s.status, s.status]), "toate", (x) => setFilter({ status: x })));
    // client și produs primele, apoi celelalte coloane de categorie
    const meta = state.analysis.meta;
    const cols = [...o.columns].sort((a, b) => (b.name === meta.customerColumn) - (a.name === meta.customerColumn) || (b.name === meta.productColumn) - (a.name === meta.productColumn));
    cols.forEach((c, i) => {
      if (c.values.length < 2) return;
      const field = pick(`f-cat-${i}`, c.name, f.cats[c.name], c.values.map((x) => [x, x]), "toate", (x) => setFilter({ cats: { [c.name]: x } }));
      if (c.more) field.querySelector("select").append(el("option", { disabled: true, text: `… și încă ${nf0.format(c.more)} (primele ${nf0.format(c.values.length)} după numărul de comenzi)` }));
      fields.push(field);
    });
    // Afișare: ce se adună, câte rânduri au clasamentele și în ce ordine
    const dv = v.dash || { measure: "delivered", top: 10, order: "desc" };
    const hasQty = state.analysis.columns.some((c) => c.role === "quantity");
    const measures = [["delivered", "Valoare livrată"], ["value", "Valoare (toate statusurile)"], ["count", "Număr de comenzi"], ["qty", "Cantitate livrată"]]
      .filter(([id]) => (id === "count") || (id === "qty" ? hasQty : meta.hasValue));
    const shows = [
      pick("v-measure", "Indicator", dv.measure, measures, null, (x) => setDash({ measure: x })),
      pick("v-top", "Clasamente", String(dv.top), [["5", "Top 5"], ["10", "Top 10"], ["20", "Top 20"]], null, (x) => setDash({ top: Number(x) })),
      pick("v-order", "Ordine", dv.order, [["desc", "Cei mai mari întâi"], ["asc", "Cei mai mici întâi"]], null, (x) => setDash({ order: x })),
    ];
    const customDash = dv.measure !== "delivered" || dv.top !== 10 || dv.order !== "desc";
    // butonul arată câte alegeri diferă de început (filtre active + afișarea schimbată), și cu panoul închis
    const vf = v.filters || {};
    const nChanged = ["from", "to", "status"].filter((k) => vf[k]).length + Object.keys(vf.cats || {}).length + (customDash ? 1 : 0);
    toggle.hidden = false;
    toggle.setAttribute("aria-expanded", String(filtersOpen));
    $("#filterCount").textContent = nChanged ? String(nChanged) : "";
    $("#filterCount").hidden = !nChanged;
    bar.hidden = !filtersOpen;
    bar.replaceChildren(
      fields.length ? el("div", { class: "filter-group" }, [
        el("div", { class: "filter-head" }, [
          el("span", { class: "controls-label", id: "filterTitle", text: "Filtre" }),
          v.active ? el("button", { type: "button", class: "btn-link", text: "Șterge filtrele", onclick: clearFilters }) : null,
        ]),
        el("div", { class: "filter-fields", role: "group", "aria-labelledby": "filterTitle" }, fields),
      ]) : null,
      el("div", { class: "filter-group" }, [
        el("div", { class: "filter-head" }, [
          el("span", { class: "controls-label", id: "showTitle", text: "Afișare (ținută minte în acest browser)" }),
          customDash ? el("button", { type: "button", class: "btn-link", text: "Revino la implicit", onclick: resetDash }) : null,
        ]),
        el("div", { class: "filter-fields", role: "group", "aria-labelledby": "showTitle" }, shows),
      ]),
    );
    // rămâne mereu în pagină (o regiune aria-live ascunsă cu hidden nu se anunță) și se schimbă doar când are alt text
    const parts = v.active ? [
      el("strong", { text: "Filtre active: " }), filterText(v.filters),
      ` · ${nf0.format(v.orders)} din ${nComenzi(v.total)}`,
      v.noDate ? ` (${nComenzi(v.noDate)} fără dată nu intră când filtrezi pe perioadă)` : "",
    ] : [el("span", { class: "visually-hidden", text: "Fără filtre: se vede tot fișierul." })];
    const probe = el("p", {}, parts);
    sum.classList.toggle("is-empty", !v.active);
    if (probe.textContent !== sum.textContent) sum.replaceChildren(...parts);
  }

  /** „Personalizează”: ce dashboard-uri și carduri vede omul. Ține doar în acest browser. */
  function renderPersonalize() {
    const box = $("#personalizePanel");
    if (!box) return;
    const hT = new Set(hiddenTabs()), hC = new Set(hiddenCards());
    const shownCount = TABS.filter((t) => !hT.has(t.id)).length;
    const tabList = el("ul", { class: "check-list" }, TABS.map((t) => {
      const on = !hT.has(t.id);
      return el("li", {}, [
        el("input", { type: "checkbox", id: `pt-${t.id}`, checked: on, disabled: on && shownCount === 1, onchange: (e) => setTabHidden(t.id, !e.target.checked) }),
        el("label", { for: `pt-${t.id}`, text: t.label }),
      ]);
    }));
    const hiddenList = Object.values(CARDS).flatMap((m) => Object.entries(m)).filter(([id]) => hC.has(id));
    const nCols = myHiddenCols(state.id).length;
    box.replaceChildren(...[
      el("h3", { text: "Dashboard-uri afișate" }),
      tabList,
      el("h3", { id: "pc-hidden-h", tabindex: "-1", text: "Carduri ascunse" }),
      hiddenList.length
        ? el("ul", { class: "hidden-cards" }, hiddenList.map(([id, name]) => el("li", {}, [
          el("span", { text: `${tabOfCard(id)} · ${name}` }),
          el("button", { type: "button", class: "btn-chip", "aria-label": `Arată cardul ${name} din ${tabOfCard(id)}`, onclick: () => setCardHidden(id, false) }, "Arată"),
        ])))
        : el("p", { class: "note-line", text: "Niciunul. Fiecare card are în colț un buton „Ascunde”." }),
      el("h3", { text: "Coloane" }),
      el("p", { class: "note-line", text: `${nCols === 0 ? "Nicio coloană ascunsă" : nCols === 1 ? "O coloană ascunsă" : `${nCols} coloane ascunse`} în acest fișier. Le ascunzi sau le arăți din „Ce am înțeles din fișier”.` }),
      hT.size || hC.size ? el("button", { type: "button", class: "btn-link", text: "Arată toate dashboard-urile și cardurile", onclick: showAllTabsAndCards }) : null,
      el("p", { class: "note-line small", text: "Se ține minte doar în acest browser, pe acest dispozitiv. Cine deschide linkul vede tot." }),
    ].filter(Boolean));   // replaceChildren(null) ar scrie „null” în pagină
    const n = hT.size + hC.size + nCols;
    $("#personalizeCount").textContent = n ? String(n) : "";
    $("#personalizeCount").hidden = !n;
  }

  const head = (title, text) => el("div", { class: "panel-head" }, el("div", {}, [el("h2", { text: title, tabindex: "-1" }), text ? el("p", { text }) : null]));
  const emptyState = (text) => el("div", { class: "empty-state" }, [el("span", { html: ICON.info, "aria-hidden": "true" }), el("span", { text })]);
  const kpi = (label, value, cur, note, opts = {}) => el("div", { class: "kpi" + (opts.hero ? " hero" : "") }, [
    el("div", { class: "label", text: label }),
    // <wbr>: moneda poate trece pe rândul ei; cifra însăși nu se rupe (word-break normal în styles.css)
    el("div", { class: "value" }, [cur ? el("span", { class: "cur", text: cur }) : null, cur ? el("wbr") : null, value]),
    note ? el("div", { class: "note" }, note) : null,
  ]);
  const plainCard = (title, sub, body, cls = "") => el("section", { class: `card chart-card ${cls}` }, [el("h3", { text: title }), sub ? el("p", { class: "sub", text: sub }) : null, ...[].concat(body)]);
  // Un card de dashboard, cu butonul „Ascunde” în colț; ascuns de om → nu se desenează deloc.
  const card = (id, title, sub, body, cls = "") => hiddenCards().includes(id) ? document.createDocumentFragment()
    : el("section", { class: `card chart-card ${cls}`, "data-card": id }, [
      el("div", { class: "card-head" }, [
        el("h3", { text: title }),
        el("button", { type: "button", class: "card-hide", title: "Ascunde cardul (doar la tine)", "aria-label": `Ascunde cardul ${title}`, html: ICON.eyeOff, onclick: () => setCardHidden(id, true) }),
      ]),
      sub ? el("p", { class: "sub", text: sub }) : null, ...[].concat(body)]);

  // Tipul graficului pe fiecare card: bare, linie (doar la luni) sau tabel. Se ține minte pe dispozitiv,
  // pe card ("claritate-charts"). Cu „Tabel”, tabelul se vede direct; altfel stă sub grafic, ca până acum.
  const CHART_LABEL = { bars: "Bare", line: "Linie", table: "Tabel" };
  const chartPrefs = () => prefs.get("claritate-charts", {});
  const chartType = (id, types) => { const t = chartPrefs()[id]; return types.includes(t) ? t : types[0]; };
  function setChartType(id, type) {
    prefs.set("claritate-charts", { ...chartPrefs(), [id]: type });
    renderPanel();
    document.querySelector(`[data-card="${id}"] .chart-switch [aria-pressed="true"]`)?.focus();
  }
  /** Un card de grafic cu alegerea tipului. draw(tip) desenează graficul; table = { cols, rows, num };
   *  after = note care rămân la orice tip (lună incompletă etc.). */
  function chartCard(id, title, sub, types, draw, table, after = []) {
    if (hiddenCards().includes(id)) return document.createDocumentFragment();
    const t = chartType(id, types);
    const sw = el("div", { class: "chart-switch", role: "group", "aria-label": `Cum arăți „${title}”` }, types.map((x) => el("button", {
      type: "button", class: "btn-chip", "aria-pressed": String(x === t), onclick: () => setChartType(id, x),
    }, CHART_LABEL[x])));
    const body = t === "table"
      ? [tableView(table.cols, table.rows, table.num), ...after]
      : [...[].concat(draw(t)), ...after, withTable(table.cols, table.rows, table.num)];
    return card(id, title, sub, [sw, ...body]);
  }
  const alertInline = (box, msg) => box.prepend(el("div", { class: "warn-box" }, [el("span", { html: ICON.warn, "aria-hidden": "true" }), el("span", { text: msg })]));

  function tableView(cols, rows, numCols = []) {
    return el("div", { class: "table-scroll" }, el("table", { class: "data" }, [
      el("thead", {}, el("tr", {}, cols.map((c, i) => el("th", { class: numCols.includes(i) ? "num" : "", scope: "col", text: c })))),
      el("tbody", {}, rows.map((r) => el("tr", {}, r.map((v, i) => el("td", { class: numCols.includes(i) ? "num" : "", text: v ?? "—" }))))),
    ]));
  }
  const withTable = (cols, rows, numCols) => el("details", { class: "table-view" }, [el("summary", { text: "Vezi datele ca tabel" }), tableView(cols, rows, numCols)]);

  // ------------------------------------------------------------------ grafice
  /** Bare orizontale, o singură serie (culoarea 1). Valoarea stă la capăt. */
  function hbars(items, cur, opts = {}) {
    if (!items.length) return emptyState("Nu există date pentru acest grafic.");
    const max = Math.max(...items.map((i) => i.value), 0) || 1;
    return el("ol", { class: "hbars" }, items.map((it) => el("li", { class: "hbar" }, [
      el("span", { class: "name", title: it.name }, [it.name, it.flag ? el("span", { class: "flag", title: it.flag, "aria-label": it.flag, text: " ⚠" }) : null]),
      el("span", { class: "val" }, [opts.fmt ? opts.fmt(it.value) : money(it.value, cur), opts.share && it.share !== undefined ? el("small", { text: pf.format(it.share) }) : null]),
      el("span", { class: "track", "aria-hidden": "true" }, el("span", { class: "fill", style: `width:${Math.max(0.5, (it.value / max) * 100)}%;${opts.color ? `background:${opts.color}` : ""}` })),
    ])));
  }

  /** Bară stivuită 100% + legendă cu valori (identitatea nu depinde doar de culoare). */
  function stackBar(parts, fmt) {
    const total = parts.reduce((a, p) => a + p.value, 0) || 1;
    const shown = parts.filter((p) => p.value > 0);
    const bar = el("div", { class: "stack", role: "img", "aria-label": parts.map((p) => `${p.label}: ${fmt(p.value)} (${pf.format(p.value / total)})`).join("; ") },
      shown.map((p) => {
        const seg = el("span", { class: "seg-part", style: `flex:${p.value};background:${p.color}` });
        seg.addEventListener("pointermove", (e) => showTip(e, `${fmt(p.value)} · ${pf.format(p.value / total)}`, p.label));
        seg.addEventListener("pointerleave", hideTip);
        return seg;
      }));
    const legend = el("ul", { class: "legend" }, parts.map((p) => el("li", {}, [
      el("span", { class: "swatch", style: `background:${p.color}`, "aria-hidden": "true" }),
      el("span", {}, [p.label, el("strong", { text: `${fmt(p.value)} · ${pf.format(p.value / total)}` })]),
    ])));
    return [bar, legend];
  }

  /** Scală „rotundă”: pas 1/2/2,5/5 × 10^n și 4 intervale egale (0, 10k, 20k…). */
  function niceScale(v, ticks = 4) {
    if (v <= 0) return { max: 1, step: 0.25 };
    const raw = v / ticks;
    const p = 10 ** Math.floor(Math.log10(raw));
    const n = raw / p;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
    return { max: step * Math.ceil(v / step - 1e-9), step };
  }

  /** Graficele SVG se desenează la lățimea reală a containerului, ca textul să rămână la 11–12px. */
  function responsive(draw, height) {
    const box = el("div", { class: "chart" });
    let lastW = 0;
    const render = () => {
      const w = Math.round(box.clientWidth);
      if (!w || w === lastW) return;
      lastW = w;
      box.replaceChildren(draw(w, height(w)));
    };
    requestAnimationFrame(render);
    if ("ResizeObserver" in window) new ResizeObserver(() => render()).observe(box);
    return box;
  }

  /** Coloane pe luni, o serie; opțional evidențiere (emfază) pentru anumite luni. */
  function columns(points, cur, opts = {}) {
    // points: [{ key, label, value, color?, tag? }]
    if (!points.length) return emptyState("Nu există date pe luni.");
    return responsive((W, H) => drawColumns(points, cur, opts, W, H), (w) => (w < 480 ? 240 : 300));
  }

  function drawColumns(points, cur, opts, W, H) {
    const fmtV = opts.fmt || ((v) => money(v, cur));
    const L = 48, R = 8, T = 24, B = 34;
    const { max, step: tick } = niceScale(Math.max(...points.map((p) => p.value), 0));
    const band = (W - L - R) / points.length;
    const bw = Math.min(24, band * 0.6);
    const y = (v) => T + (H - T - B) * (1 - v / max);
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": opts.aria || "Grafic pe luni" });
    for (let v = 0; v <= max + 1e-9; v += tick) {
      const yy = y(v);
      root.append(svg("line", { x1: L, x2: W - R, y1: yy, y2: yy, class: v === 0 ? "baseline" : "gridline" }));
      root.append(svgText(L - 8, yy + 4, compact(v), "axis-text", "end"));
    }
    const everyLabel = band < 28 ? Math.ceil(28 / band) : 1;
    points.forEach((p, i) => {
      const cx = L + band * i + band / 2;
      const h = Math.max(0, y(0) - y(p.value));
      const x = cx - bw / 2, top = y(0) - h;
      const color = p.color || "var(--series-1)";
      if (h > 0.5) {
        const r = Math.min(4, h, bw / 2);
        root.append(svg("path", { d: `M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${y(0)} Z`, fill: color }));
      } else {
        root.append(svg("line", { x1: x, x2: x + bw, y1: y(0) - 1, y2: y(0) - 1, stroke: color, "stroke-width": 2 }));
      }
      if (i % everyLabel === 0 || p.tag) root.append(svgText(cx, H - B + 18, p.label, "axis-text", "middle"));
      if (p.tag && band >= 46) root.append(svgText(cx, top - 6, p.tag, "value-text-muted", "middle"));
      const hit = svg("rect", { x: L + band * i, y: T, width: band, height: H - T - B, class: "hit", tabindex: 0, "aria-label": `${p.full || p.label}: ${fmtV(p.value)}` });
      const onShow = (e) => showTip(e, fmtV(p.value), `${p.full || p.label}${p.note ? " · " + p.note : ""}`);
      hit.addEventListener("pointermove", onShow);
      hit.addEventListener("focus", (e) => { const r = hit.getBoundingClientRect(); showTip({ clientX: r.left + r.width / 2, clientY: r.top + 20, target: hit }, fmtV(p.value), p.full || p.label); });
      hit.addEventListener("pointerleave", hideTip);
      hit.addEventListener("blur", hideTip);
      root.append(hit);
    });
    return root;
  }

  /** Linie + zonă (10%) pe luni, o serie, cu reticul și tooltip. */
  function line(points, cur, opts = {}) {
    if (points.length < 2) return columns(points, cur, opts);
    return responsive((W, H) => drawLine(points, cur, opts, W, H), (w) => (w < 480 ? 220 : 260));
  }

  function drawLine(points, cur, opts, W, H) {
    const fmtV = opts.fmt || ((v) => money(v, cur));
    const L = 48, R = 16, T = 18, B = 32;
    const { max, step: tick } = niceScale(Math.max(...points.map((p) => p.value), 0));
    const step = (W - L - R) / (points.length - 1);
    const x = (i) => L + step * i;
    const y = (v) => T + (H - T - B) * (1 - v / max);
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": opts.aria || "Evoluție pe luni" });
    for (let v = 0; v <= max + 1e-9; v += tick) {
      const yy = y(v);
      root.append(svg("line", { x1: L, x2: W - R, y1: yy, y2: yy, class: v === 0 ? "baseline" : "gridline" }));
      root.append(svgText(L - 8, yy + 4, compact(v), "axis-text", "end"));
    }
    const d = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
    root.append(svg("path", { d: `${d} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`, fill: "var(--series-1)", "fill-opacity": 0.1 }));
    root.append(svg("path", { d, fill: "none", stroke: "var(--series-1)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor((W - L - R) / 48))));
    points.forEach((p, i) => { if (i % labelEvery === 0 || i === points.length - 1) root.append(svgText(x(i), H - B + 16, p.label, "axis-text", "middle")); });
    const last = points[points.length - 1];
    root.append(svg("circle", { cx: x(points.length - 1), cy: y(last.value), r: 4.5, fill: "var(--series-1)", stroke: "var(--surface)", "stroke-width": 2 }));
    const cross = svg("line", { y1: T, y2: H - B, stroke: "var(--axis)", "stroke-width": 1, visibility: "hidden" });
    const dot = svg("circle", { r: 4.5, fill: "var(--series-1)", stroke: "var(--surface)", "stroke-width": 2, visibility: "hidden" });
    root.append(cross, dot);
    const hit = svg("rect", { x: L, y: T, width: W - L - R, height: H - T - B, class: "hit" });
    hit.addEventListener("pointermove", (e) => {
      const box = root.getBoundingClientRect();
      const px = (e.clientX - box.left) * (W / box.width);
      const i = Math.max(0, Math.min(points.length - 1, Math.round((px - L) / step)));
      const p = points[i];
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(p.value)); dot.setAttribute("visibility", "visible");
      showTip(e, fmtV(p.value), p.full || p.label);
    });
    hit.addEventListener("pointerleave", () => { cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); hideTip(); });
    root.append(hit);
    return root;
  }

  // ------------------------------------------------------------------ dashboard-uri
  function curRow(list, cur) { return list.find((x) => x.currency === cur); }

  function pSummary(panel, d, cur) {
    const s = d.summary;
    const c = curRow(s.currencies, cur);
    panel.append(head("Sumar general", `Toate comenzile valide după curățare${s.period ? `, între ${dateRo(s.period.from)} și ${dateRo(s.period.to)}` : ""}. Sumele sunt în ${curLabel(cur)}.`));
    const k = el("div", { class: "kpis" });
    k.append(kpi("Comenzi valide", nf0.format(s.orders), null, `${s.currencies.map((x) => `${nf0.format(x.count)} în ${curLabel(x.currency)}`).join(" · ")}`, { hero: true }));
    if (c) {
      k.append(kpi(`Valoare totală (${curLabel(cur)})`, nf2.format(c.total), cur, "toate statusurile"));
      k.append(kpi("Valoare medie pe comandă", nf2.format(c.avg), cur, [`mediana: `, el("strong", { text: money(c.median, cur) })]));
      k.append(kpi("Cea mai mare comandă", nf2.format(c.max), cur, `cea mai mică: ${money(c.min, cur)}`));
    }
    panel.append(k);
    if (c && c.avg > c.median * 1.3) {
      panel.append(el("p", { class: "note-line", style: "margin:-4px 0 16px" }, `Media e mult peste mediană: câteva comenzi mari trag media în sus. Pentru o comandă „tipică”, mediana (${money(c.median, cur)}) e mai reprezentativă.`));
    }
    const grid = el("div", { class: "grid-2" });
    if (s.statusCounts.length) {
      const parts = orderStatuses(s.statusCounts).map((x) => ({ label: x.status, value: x.count, color: statusColor(x.status) }));
      grid.append(chartCard("summary.status", "Comenzi pe status", "Număr de comenzi, toate monedele.", ["bars", "table"],
        () => stackBar(parts, (v) => `${nf0.format(v)} com.`),
        { cols: ["Status", "Comenzi"], rows: parts.map((p) => [p.label, nf0.format(p.value)]), num: [1] }));
    } else {
      grid.append(card("summary.status", "Comenzi pe status", null, emptyState("Fișierul nu are o coloană de status, așa că toate comenzile sunt tratate la fel.")));
    }
    grid.append(card("summary.contents", "Ce conține fișierul", null, el("ul", { class: "clean-list" }, [
      s.customers !== null ? el("li", {}, [iconBadge("rows"), el("span", {}, [el("span", { class: "n", text: nf0.format(s.customers) }), ` valori distincte în „${state.analysis.meta.customerColumn}”`])]) : null,
      s.products !== null ? el("li", {}, [iconBadge("rows"), el("span", {}, [el("span", { class: "n", text: nf0.format(s.products) }), ` valori distincte în „${state.analysis.meta.productColumn}”`])]) : null,
      el("li", {}, [iconBadge("num"), el("span", {}, [el("span", { class: "n", text: s.currencies.map((x) => curLabel(x.currency)).join(", ") || "—" }), " — sumele sunt calculate separat pe fiecare monedă"])]),
      s.noValueOrders ? el("li", {}, [iconBadge("warn"), el("span", {}, [el("span", { class: "n", text: nf0.format(s.noValueOrders) }), " comenzi fără valoare numerică (excluse din sume)"])]) : null,
    ])));
    panel.append(grid);
  }

  function orderStatuses(list) {
    return [...list].sort((a, b) => {
      const ia = STATUS_ORDER.indexOf(a.status), ib = STATUS_ORDER.indexOf(b.status);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }

  // ------------------------------------------------------------------ indicatorul ales, topul, ordinea
  // Ce se adună (valoare / număr de comenzi / cantitate) îl alege omul; statusul îl dă dashboard-ul
  // (livrat, pierdut…). Cifrele le calculează serverul (aggregate.ts); aici doar etichetele și formatul.
  const MEASURE_LABEL = { delivered: "Valoare livrată", value: "Valoare (toate statusurile)", count: "Număr de comenzi", qty: "Cantitate livrată" };
  const nfQ = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 3 });
  const dashView = () => (state.analysis && state.analysis.dashboards.view) || { measure: "delivered", top: 10, order: "desc" };
  const whatOf = (m) => m === "count" ? "count" : m === "qty" ? "qty" : "value";
  /** o cifră a indicatorului, de citit: bani cu moneda, „12 comenzi”, cantitate */
  const fmtWhat = (w, cur) => (v) => w === "value" ? money(v, cur) : w === "count" ? nComenzi(v) : nfQ.format(v);
  /** aceeași cifră într-o celulă de tabel (fără monedă, care e în antet) */
  const cellWhat = (w) => (v) => w === "value" ? nf2.format(v) : w === "count" ? nf0.format(v) : nfQ.format(v);
  const topTitle = (col) => { const v = dashView(); return `${v.order === "asc" ? "Ultimii" : "Top"} ${v.top} după „${col}”`; };
  const orderNote = () => dashView().order === "asc" ? " De la cel mai mic în sus." : "";

  function pDelivered(panel, d, cur) {
    const x = d.delivered, w = whatOf(dashView().measure);
    const L = { value: "Venit livrat", count: "Comenzi livrate", qty: "Cantitate livrată" }[w];
    panel.append(head("Venit livrat", x.assumedAll
      ? "Fișierul nu are coloană de status, deci toate comenzile sunt socotite venit."
      : "Doar comenzile cu status Livrată: bani care au intrat efectiv."));
    const row = curRow(x.byCurrency, cur);
    if (!x.available || !row) { panel.append(emptyState("Nu am găsit valori numerice pentru acest calcul. Verifică rolurile coloanelor.")); return; }
    const k = el("div", { class: "kpis" });
    k.append(kpi(`Venit livrat (${curLabel(cur)})`, nf2.format(row.total), cur, `${nComenzi(row.count)} livrate`, { hero: true }));
    for (const o of x.byCurrency.filter((o) => o.currency !== cur)) k.append(kpi(`Venit livrat (${curLabel(o.currency)})`, nf2.format(o.total), o.currency, `${nComenzi(o.count)}`));
    panel.append(k);
    const grid = el("div", { class: "grid-2" });
    if (x.monthly) {
      const vals = x.monthly.series[cur] || [];
      const pts = x.monthly.months.map((m, i) => ({ label: monthShort(m), full: monthLong(m), value: vals[i] || 0 }));
      const o = { aria: `${L} pe luni în ${curLabel(cur)}`, fmt: fmtWhat(w, cur) };
      grid.append(chartCard("delivered.monthly", "Evoluție pe luni", `${L} pe lună, ${curLabel(cur)}.`, ["line", "bars", "table"],
        (t) => t === "line" ? line(pts, cur, o) : columns(pts, cur, o),
        { cols: ["Luna", `${L} (${curLabel(cur)})`], rows: pts.map((p) => [p.full, cellWhat(w)(p.value)]), num: [1] }));
    }
    if (x.topProducts) {
      const items = x.topProducts[cur] || [];
      const col = state.analysis.meta.productColumn;
      grid.append(chartCard("delivered.topProducts", topTitle(col), `După ${L.toLowerCase()}, ${curLabel(cur)}.${orderNote()}`, ["bars", "table"],
        () => hbars(items, cur, { share: true, fmt: fmtWhat(w, cur) }),
        { cols: [col, L, "Pondere", ...(w === "count" ? [] : ["Comenzi"])], rows: items.map((i) => [i.name, cellWhat(w)(i.value), pf.format(i.share), ...(w === "count" ? [] : [i.count])]), num: [1, 2, 3] }));
    }
    panel.append(grid);
  }

  function pLost(panel, d, cur) {
    const x = d.lost, w = whatOf(dashView().measure);
    const LL = { value: "Venit pierdut", count: "Comenzi pierdute", qty: "Cantitate pierdută" }[w];
    panel.append(head("Venit pierdut", "Comenzile cu status Retur sau Anulată: bani care păreau câștigați, dar n-au mai intrat."));
    if (!x.available) { panel.append(emptyState("Fișierul nu are o coloană de status, deci nu se poate separa venitul pierdut.")); return; }
    const row = curRow(x.byCurrency, cur);
    if (!row) { panel.append(emptyState(`Nu există comenzi în ${curLabel(cur)}.`)); return; }
    const k = el("div", { class: "kpis" });
    k.append(kpi(`Venit pierdut (${curLabel(cur)})`, nf2.format(row.lost), cur, `${pf.format(row.share)} din valoarea tuturor comenzilor`, { hero: true }));
    k.append(kpi("Din retururi", nf2.format(row.retur), cur, `${nComenzi(x.counts.retur)} returnate (toate monedele)`));
    k.append(kpi("Din anulări", nf2.format(row.anulata), cur, `${nComenzi(x.counts.anulata)} anulate (toate monedele)`));
    k.append(kpi("Rata de pierdere", pf.format((x.counts.retur + x.counts.anulata) / (x.counts.total || 1)), null, "din numărul total de comenzi"));
    panel.append(k);
    const grid = el("div", { class: "grid-2" });
    const split = [{ label: "Retur", value: row.retur, color: "var(--st-retur)" }, { label: "Anulată", value: row.anulata, color: "var(--st-anulata)" }];
    grid.append(chartCard("lost.split", "Retur vs. anulare", `Împărțirea venitului pierdut, ${curLabel(cur)}.`, ["bars", "table"],
      () => stackBar(split, (v) => money(v, cur)),
      { cols: ["Tip", `Valoare (${curLabel(cur)})`, "Pondere"], rows: split.map((x) => [x.label, nf2.format(x.value), pf.format(x.value / ((row.retur + row.anulata) || 1))]), num: [1, 2] }));
    const tc = (x.topCustomers && x.topCustomers[cur]) || [];
    const col = state.analysis.meta.customerColumn || "client";
    const C = cellWhat(w);
    grid.append(chartCard("lost.topCustomers", `${dashView().order === "asc" ? "Cele mai mici" : "Cele mai mari"} pierderi pe ${col}`, `${LL}, retur + anulată, ${curLabel(cur)}.`, ["bars", "table"],
      () => hbars(tc.map((t) => ({ name: t.name, value: t.value })), cur, { color: "var(--st-anulata)", fmt: fmtWhat(w, cur) }),
      { cols: [state.analysis.meta.customerColumn || "Client", LL, "Retur", "Anulată", ...(w === "count" ? [] : ["Comenzi"])], rows: tc.map((t) => [t.name, C(t.value), C(t.retur), C(t.anulata), ...(w === "count" ? [] : [t.count])]), num: [1, 2, 3, 4] }));
    panel.append(grid);
  }

  function pMonths(panel, d, cur) {
    const x = d.months, m0 = dashView().measure, w = whatOf(m0), F = fmtWhat(w, cur), C = cellWhat(w);
    const ML = MEASURE_LABEL[m0];
    const deliveredLike = m0 === "delivered" || m0 === "qty";
    const zeroText = deliveredLike ? "nimic livrat" : m0 === "count" ? "nicio comandă" : "valoare 0";
    panel.append(head("Cea mai bună și cea mai slabă lună", `După ${ML.toLowerCase()} din fiecare lună.${deliveredLike ? " Lunile cu comenzi, dar fără nimic livrat, intră cu 0." : ""}`));
    if (!x.available) { panel.append(emptyState("Fișierul nu are o coloană de dată pe care s-o pot citi, deci nu pot compara lunile.")); return; }
    const row = x.byCurrency.find((b) => b.currency === cur);
    if (!row) { panel.append(emptyState(`Nu există comenzi în ${curLabel(cur)}.`)); return; }
    const byMonth = Object.fromEntries(row.months.map((m) => [m.month, m]));
    const bestM = byMonth[row.best[0]], worstM = byMonth[row.worst[0]];
    const k = el("div", { class: "kpis" });
    k.append(kpi("Cea mai bună lună", row.best.map(monthLong).join(", "), null, F(bestM.amount), { hero: true }));
    k.append(kpi("Cea mai slabă lună", row.worst.map(monthLong).join(", "), null, [F(worstM.amount), worstM.zero ? ` · ${zeroText}` : ""]));
    const withChange = row.months.filter((m) => m.change !== null);
    const lastM = row.months[row.months.length - 1];
    if (lastM.change !== null) {
      const up = lastM.change >= 0;
      k.append(kpi(`Ultima lună (${monthLong(lastM.month)})`, C(lastM.amount), w === "value" ? cur : null, [
        el("span", { class: `delta ${up ? "up" : "down"}`, html: up ? ICON.up : ICON.down }),
        ` ${up ? "+" : ""}${pf.format(lastM.change)} față de luna anterioară`,
      ]));
    }
    const nZero = row.months.filter((m) => m.zero).length;
    k.append(kpi("Luni analizate", nf0.format(row.months.length), null, withChange.length ? `${nZero} ${deliveredLike ? "fără livrări" : "cu 0"}` : null));
    panel.append(k);

    const best = new Set(row.best), worst = new Set(row.worst);
    const pts = row.months.map((m) => ({
      key: m.month, label: monthShort(m.month), full: monthLong(m.month), value: m.amount,
      color: best.has(m.month) ? "var(--st-livrata)" : worst.has(m.month) ? "var(--st-anulata)" : "var(--series-muted)",
      tag: best.has(m.month) ? "maxim" : worst.has(m.month) ? "minim" : (m.incomplete ? "incompletă" : ""),
      note: m.incomplete ? "lună incompletă" : m.zero ? zeroText : "",
    }));
    const notes = [];
    if (x.incompleteMonth && byMonth[x.incompleteMonth]) notes.push(el("p", { class: "note-line" }, [el("span", { class: "pill warn", text: "lună incompletă" }), ` ${monthLong(x.incompleteMonth)}: datele se opresc pe ${dateRo(x.lastDate)}, deci luna nu e comparabilă cu celelalte.`]));
    const zero = row.months.filter((m) => m.zero).map((m) => monthLong(m.month));
    if (zero.length) notes.push(el("p", { class: "note-line" }, [el("span", { class: "pill bad", text: deliveredLike ? "0 livrări" : "0" }), ` ${zero.join(", ")}: ${deliveredLike ? "au existat comenzi, dar niciuna livrată." : "indicatorul e 0 în aceste luni."}`]));
    const mo = { aria: `${ML} pe luni în ${curLabel(cur)}; cea mai bună ${row.best.map(monthLong).join(", ")}, cea mai slabă ${row.worst.map(monthLong).join(", ")}`, fmt: F };
    const mt = chartType("months.chart", ["bars", "line", "table"]);
    panel.append(chartCard("months.chart", `${ML} pe lună (${curLabel(cur)})`, mt === "bars" ? "Verde = cea mai bună lună, roșu = cea mai slabă, gri = restul." : `Cea mai bună: ${row.best.map(monthLong).join(", ")}; cea mai slabă: ${row.worst.map(monthLong).join(", ")}.`, ["bars", "line", "table"],
      (t) => t === "line" ? line(pts, cur, mo) : columns(pts, cur, mo),
      { cols: ["Luna", ML, ...(m0 === "count" ? [] : ["Comenzi"]), "Față de luna anterioară"], rows: row.months.map((m) => [
        monthLong(m.month) + (m.incomplete ? " (incompletă)" : ""), C(m.amount), ...(m0 === "count" ? [] : [m.orders]), m.change === null ? "—" : `${m.change >= 0 ? "+" : ""}${pf.format(m.change)}`,
      ]), num: m0 === "count" ? [1, 2] : [1, 2, 3] }, notes));
  }

  function pTop(panel, d, cur) {
    const x = d.top, m0 = dashView().measure, w = whatOf(m0);
    const basis = !state.analysis.meta.hasStatus && m0 === "delivered" ? "valoarea tuturor comenzilor (fișierul nu are status)" : MEASURE_LABEL[m0].toLowerCase();
    panel.append(head("Top clienți și produse", `După ${basis}, ${curLabel(cur)}. Ponderea e din totalul în aceeași monedă.${orderNote()}`));
    if (!x.customers && !x.products) { panel.append(emptyState("Nu am găsit coloane de tip categorie (client, produs…). Poți marca una din „Ce am înțeles din fișier”.")); return; }
    const conflictNames = new Set(x.conflicts.flatMap((c) => c.names));
    if (x.conflicts.length) {
      // Un ID pe rânduri diferite e de obicei un număr dat de două ori din greșeală (comenzile sunt reale),
      // nu o comandă dublată; deci textul spune ambele cazuri și duce la rânduri, în „Ce am curățat”.
      const linesOf = (id) => (state.analysis.report.conflicts.find((c) => c.id === id) || {}).lines || [];
      const where = (c) => { const ls = linesOf(c.id); return ls.length ? `${ls.length === 1 ? "linia" : "liniile"} ${andList(ls.map(String))}` : ""; };
      const one = x.conflicts.length === 1, n = conflictNames.size;
      const ids = one
        ? `ID-ul ${x.conflicts[0].id} apare pe mai multe rânduri cu conținut diferit${where(x.conflicts[0]) ? ` (${where(x.conflicts[0])})` : ""}.`
        : `ID-urile ${andList(x.conflicts.map((c) => c.id))} apar pe mai multe rânduri cu conținut diferit (${x.conflicts.map((c) => `${c.id}: ${where(c) || "—"}`).join("; ")}).`;
      const who = n ? ` Dacă unul dintre rânduri e o greșeală, ${andList([...conflictNames])} ${n === 1 ? "poate avea o valoare prea mare" : "pot avea valori prea mari"} (${n === 1 ? "marcat" : "marcați"} cu ⚠).` : "";
      panel.append(el("div", { class: "warn-box", style: "margin:0 0 16px" }, [el("span", { html: ICON.warn, "aria-hidden": "true" }),
        el("div", { class: "conflict-body" }, [
          el("p", { text: `Atenție: ${ids} Le-am păstrat pe toate. Dacă sunt comenzi diferite cărora li s-a dat din greșeală același număr, cifrele sunt corecte.${who}` }),
          el("button", { type: "button", class: "btn btn-secondary", onclick: () => showConflicts(x.conflicts[0].id) }, `Vezi ${one ? "rândurile" : "rândurile duplicate"} și alege ce păstrezi`),
        ])]));
    }
    // un ID duplicat lămurit de om (a scos un rând) nu mai are avertisment; spunem doar că l-a scos
    const exLines = ((state.analysis.view || {}).excluded || []);
    if (exLines.length) panel.append(el("p", { class: "note-line hidden-note", text: `Fără ${exLines.length === 1 ? "linia" : "liniile"} ${andList(exLines.map(String))}, ${exLines.length === 1 ? "scoasă" : "scoase"} de tine dintr-un ID duplicat (doar în acest browser). Schimbi din „Ce am curățat”.` }));
    const grid = el("div", { class: "grid-2" });
    const mk = (id, title, items) => chartCard(id, topTitle(title), null, ["bars", "table"],
      () => hbars(items.map((i) => ({ ...i, flag: conflictNames.has(i.name) ? "conține un ID duplicat cu conținut diferit" : null })), cur, { share: true, fmt: fmtWhat(w, cur) }),
      { cols: [title, MEASURE_LABEL[m0], "Pondere", ...(w === "count" ? [] : ["Comenzi"])], rows: items.map((i) => [i.name, cellWhat(w)(i.value), pf.format(i.share), ...(w === "count" ? [] : [i.count])]), num: [1, 2, 3] });
    if (x.customers) grid.append(mk("top.customers", x.customerColumn, x.customers[cur] || []));
    if (x.products) grid.append(mk("top.products", x.productColumn, x.products[cur] || []));
    panel.append(grid);
  }

  function pHealth(panel, d, cur) {
    const x = d.health, w = whatOf(dashView().measure);
    const HL = { value: "Valoare", count: "Comenzi", qty: "Cantitate" }[w];
    panel.append(head("Starea comenzilor", "Cât din ce se comandă ajunge livrat și cât rămâne blocat sau se pierde."));
    if (!x.available) { panel.append(emptyState("Fișierul nu are o coloană de status, deci nu pot calcula ratele de retur și anulare.")); return; }
    const k = el("div", { class: "kpis" });
    const delivered = x.statuses.find((s) => s.status === "Livrată");
    k.append(kpi("Rata de livrare", pf.format(delivered ? delivered.share : 0), null, "din numărul de comenzi", { hero: true }));
    k.append(kpi("Rata de retur", pf.format(x.returnRate), null, [el("span", { class: "pill warn", text: "Retur" })]));
    k.append(kpi("Rata de anulare", pf.format(x.cancelRate), null, [el("span", { class: "pill bad", text: "Anulată" })]));
    k.append(kpi(`Blocat „În curs” (${curLabel(cur)})`, nf2.format(x.pending[cur] || 0), cur, `${nComenzi(x.pendingCount)} în curs (toate monedele)`));
    panel.append(k);
    const statuses = orderStatuses(x.statuses);
    const grid = el("div", { class: "grid-2" });
    grid.append(chartCard("health.count", "Comenzi pe status", "Număr de comenzi.", ["bars", "table"],
      () => stackBar(statuses.map((s) => ({ label: s.status, value: s.count, color: statusColor(s.status) })), (v) => `${nf0.format(v)} com.`),
      { cols: ["Status", "Comenzi", "Pondere"], rows: statuses.map((s) => [s.status, nf0.format(s.count), pf.format(s.share)]), num: [1, 2] }));
    const sub = { value: "Unde se află banii.", count: "Comenzile în această monedă.", qty: "Câtă cantitate e în fiecare status." }[w];
    grid.append(chartCard("health.value", `${HL} pe status (${curLabel(cur)})`, sub, ["bars", "table"],
      () => stackBar(statuses.map((s) => ({ label: s.status, value: s.values[cur] || 0, color: statusColor(s.status) })), fmtWhat(w, cur)),
      { cols: ["Status", "Comenzi", "Pondere", `${HL} (${curLabel(cur)})`], rows: statuses.map((s) => [s.status, s.count, pf.format(s.share), cellWhat(w)(s.values[cur] || 0)]), num: [1, 2, 3] }));
    panel.append(grid);
  }


  // ------------------------------------------------------------------ pivot
  // Ce e pe rânduri / coloane și ce se calculează; calculul îl face serverul (backend/core/pivot.ts).
  function pivotQuery(spec, extra = {}) {
    const q = new URLSearchParams({ id: state.id });
    if (!spec && myDash().measure) q.set("measure", myDash().measure);   // pivotul implicit, pe indicatorul ales
    if (spec) {
      q.set("rows", spec.rows); q.set("cols", spec.cols ?? "none"); q.set("measure", spec.measure);
      if (state.currency !== null) q.set("currency", state.currency);
    }
    for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
    return q;
  }

  function pivotTable(p) {
    const isMoney = p.spec.measure === "delivered" || p.spec.measure === "value";
    const fmt = (v) => v === 0 ? "—" : isMoney ? nf2.format(v) : nf0.format(v);
    const corner = p.colLabel ? `${p.rowLabel} ↓  ${p.colLabel} →` : p.rowLabel;
    const headRow = [corner, ...p.columns.map((c) => c.label), "Total"];
    return el("div", { class: "table-scroll pivot-scroll" }, el("table", { class: "data pivot" }, [
      el("thead", {}, el("tr", {}, headRow.map((h, i) => el("th", { scope: "col", class: i ? "num" : "", text: h })))),
      el("tbody", {}, p.rows.map((r) => el("tr", {}, [
        el("th", { scope: "row", text: r.key }),
        ...r.cells.map((v) => el("td", { class: "num" + (v === 0 ? " zero" : ""), text: fmt(v) })),
        el("td", { class: "num total", text: fmt(r.total) }),
      ]))),
      el("tfoot", {}, el("tr", {}, [
        el("th", { scope: "row", text: "Total" }),
        ...p.colTotals.map((v) => el("td", { class: "num", text: fmt(v) })),
        el("td", { class: "num total", text: fmt(p.grand) }),
      ])),
    ]));
  }

  async function pPivot(panel) {
    panel.append(head("Tabel pivot", "Alegi ce e pe rânduri, ce e pe coloane și ce se adună — ca un pivot din Excel, fără formule. Totalurile sunt calculate de cod."));
    const box = el("div", { class: "pivot-box" }, el("span", { class: "loading" }, [el("span", { class: "spinner", "aria-hidden": "true" }), "Calculez…"]));
    panel.append(box);
    const id = state.id;
    try {
      let res;
      try { res = await postJson(`/api/pivot?${pivotQuery(state.pivot)}`, { view: viewFor(id) }); }
      catch (err) {
        // o coloană ascunsă între timp nu mai poate sta pe rânduri/coloane: revin la pivotul implicit
        if (!state.pivot) throw err;
        state.pivot = null;
        res = await postJson(`/api/pivot?${pivotQuery(null)}`, { view: viewFor(id) });
      }
      if (state.tab !== "pivot" || state.id !== id) return; // utilizatorul a plecat între timp
      state.pivot = { rows: res.pivot.spec.rows, cols: res.pivot.spec.cols, measure: res.pivot.spec.measure };
      state.pivotMeta = { dimensions: res.dimensions, measures: res.measures };
      const p = res.pivot;
      const pick = (label, key, options, includeNone) => {
        const sel = el("select", { id: `pv-${key}`, onchange: (e) => {
          const v = e.target.value;
          if (key === "measure") return setDash({ measure: v });   // același indicator peste tot
          state.pivot = { ...state.pivot, [key]: key === "cols" && v === "none" ? null : v };
          if (state.pivot.cols && state.pivot.cols === state.pivot.rows) state.pivot.cols = null;
          renderPanel();
        } }, [
          ...(includeNone ? [el("option", { value: "none", text: "— fără coloane —" })] : []),
          ...options.map((o) => el("option", { value: o.id, text: o.label })),
        ]);
        sel.value = (key === "cols" ? state.pivot.cols ?? "none" : state.pivot[key]);
        return el("label", { class: "pv-field", for: `pv-${key}` }, [el("span", { text: label }), sel]);
      };
      const dims = res.dimensions;
      const controls = el("div", { class: "pv-controls" }, [
        pick("Rânduri", "rows", dims, false),
        pick("Coloane", "cols", dims.filter((d) => d.id !== state.pivot.rows), true),
        pick("Valoare", "measure", res.measures.filter((m) => state.analysis.meta.hasValue || m.id === "count"), false),
      ]);
      const meta = [nComenzi(p.orders)];
      if (p.currency !== null) meta.push(`sume în ${curLabel(p.currency)}`);
      const foot = el("div", { class: "detail-foot" }, [
        el("span", { text: meta.join(" · ") }),
        el("button", { class: "btn-link", type: "button", text: "Descarcă pivotul (CSV)", onclick: () => download(`/api/pivot?${pivotQuery(state.pivot, { format: "csv" })}`, "pivot.csv", foot, { view: viewFor(state.id) }) }),
      ]);
      box.replaceChildren(controls,
        p.rows.length ? pivotTable(p) : emptyState("Nu există comenzi pentru această combinație."),
        foot,
        ...p.notes.map((n) => el("p", { class: "note-line", text: n })));
    } catch (e) {
      box.replaceChildren(emptyState(e.message));
    }
  }

  async function download(url, filename, where, body) {
    try {
      const r = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
      if (!r.ok) throw new Error("Nu am putut pregăti fișierul.");
      const href = URL.createObjectURL(await r.blob());
      const link = el("a", { href, download: filename });
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 2000);
    } catch (e) { where.append(el("span", { class: "error-text", text: e.message })); }
  }

  // ------------------------------------------------------------------ raport (de salvat ca PDF)
  // Cifre cheie + grafic pe luni, top clienți și produse, pivotul ales, venit pierdut + ce s-a curățat.
  // Tot fișierul sau o singură lună. „Salvează ca PDF” = tipărirea browserului (fără bibliotecă).
  async function openReport(month = "") {
    const dlg = $("#report");
    dlg.hidden = false;
    $("#reportMonth").closest("label").hidden = false;
    reportReturn = "#openReport";
    document.body.classList.add("report-open");
    const body = $("#reportBody");
    body.replaceChildren(el("span", { class: "loading" }, [el("span", { class: "spinner", "aria-hidden": "true" }), "Pregătesc raportul…"]));
    $("#reportClose").focus();
    const fv = state.analysis.view;
    if (fv && fv.active && fv.orders === 0) { body.replaceChildren(emptyState("Nicio comandă nu trece de filtrele alese, deci n-am ce pune în raport. Schimbă sau șterge un filtru.")); return; }
    try {
      const q = new URLSearchParams({ id: state.id }); if (month) q.set("month", month);
      const [rep, piv] = await Promise.all([
        postJson(`/api/report?${q}`, { view: viewFor(state.id) }),
        postJson(`/api/pivot?${pivotQuery(state.pivot, { month })}`, { view: viewFor(state.id) }).catch(() => null),
      ]);
      const sel = $("#reportMonth");
      sel.replaceChildren(el("option", { value: "", text: "Tot fișierul" }), ...rep.months.map((m) => el("option", { value: m, text: monthLong(m) })));
      sel.value = month;
      renderReport(body, rep, piv && piv.pivot);
    } catch (e) {
      body.replaceChildren(emptyState(e.message));
    }
  }

  let reportReturn = "#openReport";
  function closeReport() {
    $("#report").hidden = true;
    document.body.classList.remove("report-open");
    $(reportReturn)?.focus();
  }

  // Raportul comparației: aceeași fereastră și același stil de tipărire ca raportul unui fișier.
  function openCompareReport() {
    const c = cmp.data; if (!c) return;
    const [la, lb] = c.labels, cur = c.currency;
    $("#report").hidden = false;
    document.body.classList.add("report-open");
    $("#reportMonth").closest("label").hidden = true; // perioadele sunt chiar cele două fișiere
    reportReturn = "#cmpReport";
    const body = $("#reportBody");
    const section = (title, ...kids) => el("section", { class: "report-section" }, [el("h2", { text: title }), ...kids]);
    body.replaceChildren(el("header", { class: "report-head" }, [
      el("p", { class: "report-kicker", text: "Raport de comparație" }),
      el("h1", { text: `${la} → ${lb}` }),
      el("p", { class: "report-meta", text: `${c.files[0]}${c.periods[0] ? ` (${c.periods[0]})` : ""} · ${c.files[1]}${c.periods[1] ? ` (${c.periods[1]})` : ""} · Sume în ${curLabel(cur)} · Generat pe ${dateRo(new Date().toISOString().slice(0, 10))} cu Claritate` }),
    ]));

    // pe ce se compară
    body.append(section("Pe ce se compară", ...compareSchemaView(c)));

    // cifre cheie
    const kRows = c.kpis.map((k) => {
      const isPct = /%/.test(k.label);
      const f = (v) => v === null ? "—" : isPct ? `${nf1.format(v)}%` : k.money ? nf2.format(v) : nf0.format(v);
      const d = k.diff === null ? "—" : isPct ? `${signedPct(k.diff).replace("%", "")} pp` : k.money ? signedMoney(k.diff, "") : signedNum(k.diff);
      return [k.label, f(k.a), f(k.b), d, isPct ? "—" : signedPct(k.pct)];
    });
    body.append(section("Cifre cheie", tableView(["Indicator", la, lb, "Diferență", "%"], kRows, [1, 2, 3, 4])));

    // luni
    if (c.months.length) {
      body.append(section(`${c.hasStatus ? "Venit livrat" : "Valoare"} pe lună (${curLabel(cur)})`,
        el("ul", { class: "legend cmp-legend" }, [
          el("li", {}, [el("span", { class: "swatch", style: `background:${C_A}` }), la]),
          el("li", {}, [el("span", { class: "swatch", style: `background:${C_B}` }), lb]),
        ]),
        pairColumns(c.months, cur, la, lb),
        tableView(["Luna", la, lb, "Diferență"], c.months.map((m) => [m.label, nf2.format(m.a), nf2.format(m.b), signedMoney(m.b - m.a, "")]), [1, 2, 3])));
    }

    // câte un tabel pe fiecare coloană comună (primele 15 după valoare, ca să încapă pe pagină)
    const tagText = (t) => c.sameCalendar && t === "nou" ? `doar în ${lb}` : c.sameCalendar && t === "dispărut" ? `doar în ${la}` : t;
    for (const dim of c.dimensions) {
      const rows = dim.rows.slice(0, 15).map((r) => [r.key, nf2.format(r.a), nf2.format(r.b), signedMoney(r.diff, ""), signedPct(r.pct), tagText(r.tag)]);
      const counts = {}; for (const r of dim.rows) counts[tagText(r.tag)] = (counts[tagText(r.tag)] || 0) + 1;
      body.append(section(`După „${dim.name}”`,
        el("p", { class: "sub", text: `${c.hasStatus ? "Venit livrat" : "Valoare"}, ${curLabel(cur)} · ${Object.entries(counts).map(([t, n]) => `${n} ${t}`).join(" · ")}${dim.rows.length > 15 ? ` · primele 15 din ${dim.rows.length}` : ""}` }),
        tableView([dim.name, la, lb, "Diferență", "%", ""], rows, [1, 2, 3, 4])));
    }
    body.append(el("p", { class: "report-foot", text: "Toate cifrele sunt calculate de cod, după reguli fixe (fără AI). Monedele nu sunt convertite între ele." }));
    $("#reportClose").focus();
  }

  function renderReport(body, rep, pivot) {
    const d = rep.dashboards, cur = state.currency, m = rep.meta;
    const s = d.summary;
    const period = rep.month ? monthLong(rep.month) : s.period ? `${dateRo(s.period.from)} – ${dateRo(s.period.to)}` : "toată perioada din fișier";
    const today = new Date();
    const section = (title, ...kids) => el("section", { class: "report-section" }, [el("h2", { text: title }), ...kids]);
    body.replaceChildren();

    body.append(el("header", { class: "report-head" }, [
      el("p", { class: "report-kicker", text: "Raport de vânzări" }),
      el("h1", { text: m.filename }),
      el("p", { class: "report-meta", text: `Perioada: ${period} · Sume în ${curLabel(cur)} · Generat pe ${dateRo(today.toISOString().slice(0, 10))} cu Claritate` }),
      state.analysis.view && state.analysis.view.active ? el("p", { class: "report-meta", text: `Filtre: ${filterText(state.analysis.view.filters)} (${nf0.format(state.analysis.view.orders)} din ${nComenzi(state.analysis.view.total)})` }) : null,
      state.analysis.view && (state.analysis.view.excluded || []).length ? el("p", { class: "report-meta", text: `Fără ${state.analysis.view.excluded.length === 1 ? "linia" : "liniile"} ${andList(state.analysis.view.excluded.map(String))} din fișier (dintr-un ID duplicat cu conținut diferit, scoase la verificare).` }) : null,
    ]));

    // 1. cifre cheie + grafic pe luni
    const del = curRow(d.delivered.byCurrency, cur);
    const lost = d.lost.available ? curRow(d.lost.byCurrency, cur) : null;
    const sc = curRow(s.currencies, cur);
    const k = el("div", { class: "kpis" });
    k.append(kpi(d.delivered.assumedAll ? `Venit (${curLabel(cur)})` : `Venit livrat (${curLabel(cur)})`, del ? nf2.format(del.total) : "—", del ? cur : null, del ? `${nComenzi(del.count)} livrate` : null, { hero: true }));
    k.append(kpi("Comenzi valide", nf0.format(s.orders), null, s.currencies.map((x) => `${nf0.format(x.count)} în ${curLabel(x.currency)}`).join(" · ")));
    if (sc) k.append(kpi("Valoare medie pe comandă", nf2.format(sc.avg), cur, `mediana: ${money(sc.median, cur)}`));
    if (lost) k.append(kpi(`Venit pierdut (${curLabel(cur)})`, nf2.format(lost.lost), cur, `retur ${money(lost.retur, cur)} · anulat ${money(lost.anulata, cur)}`));
    const kids = [k];
    const rw = whatOf((d.view || {}).measure || "delivered");
    const rL = { value: "Venit livrat", count: "Comenzi livrate", qty: "Cantitate livrată" }[rw];
    if (d.delivered.monthly && !rep.month) {
      const vals = d.delivered.monthly.series[cur] || [];
      const pts = d.delivered.monthly.months.map((mm, i) => ({ label: monthShort(mm), full: monthLong(mm), value: vals[i] || 0 }));
      kids.push(el("h3", { text: `${rL} pe lună (${curLabel(cur)})` }), line(pts, cur, { aria: `${rL} pe luni în ${curLabel(cur)}`, fmt: fmtWhat(rw, cur) }));
      if (d.months.incompleteMonth) kids.push(el("p", { class: "note-line", text: `${monthLong(d.months.incompleteMonth)} e lună incompletă: datele se opresc pe ${dateRo(d.months.lastDate)}.` }));
    }
    body.append(section("Cifre cheie", ...kids));

    // 2. top clienți și produse
    const tops = [];
    const rv = d.view || { measure: "delivered", top: 10, order: "desc" };
    const topList = (title, items) => el("div", { class: "report-col" }, [el("h3", { text: `${rv.order === "asc" ? "Ultimii" : "Top"} ${rv.top} după „${title}”` }), items.length ? hbars(items, cur, { share: true, fmt: fmtWhat(whatOf(rv.measure), cur) }) : emptyState("Fără date în această monedă.")]);
    if (d.top.customers) tops.push(topList(d.top.customerColumn, d.top.customers[cur] || []));
    if (d.top.products) tops.push(topList(d.top.productColumn, d.top.products[cur] || []));
    const hidT = new Set(hiddenTabs());   // dashboard-urile ascunse de om lipsesc și din raport
    if (tops.length && !hidT.has("top")) body.append(section(`Top clienți și produse (după ${MEASURE_LABEL[rv.measure].toLowerCase()})`, el("div", { class: "grid-2" }, tops)));

    // 3. pivotul ales
    if (pivot && !hidT.has("pivot")) {
      const sub = `${pivot.rowLabel}${pivot.colLabel ? ` × ${pivot.colLabel}` : ""} · ${pivot.measureLabel}${pivot.currency !== null ? ` (${curLabel(pivot.currency)})` : ""}`;
      body.append(section("Tabel pivot", el("p", { class: "sub", text: sub }), pivot.rows.length ? pivotTable(pivot) : emptyState("Nu există comenzi pentru acest pivot."), ...pivot.notes.map((n) => el("p", { class: "note-line", text: n }))));
    }

    // 4. venit pierdut + curățare
    const lostKids = [];
    if (lost && !hidT.has("lost")) {
      lostKids.push(el("p", {}, `Retur + anulare: ${money(lost.lost, cur)} (${pf.format(lost.share)} din valoarea tuturor comenzilor în ${curLabel(cur)}) · ${nComenzi(d.lost.counts.retur)} returnate, ${nf0.format(d.lost.counts.anulata)} anulate.`));
      const tc = (d.lost.topCustomers && d.lost.topCustomers[cur]) || [];
      if (tc.length) lostKids.push(el("h3", { text: `${rv.order === "asc" ? "Cele mai mici" : "Cele mai mari"} pierderi pe „${m.customerColumn || "client"}”` }), hbars(tc.slice(0, 5).map((t) => ({ name: t.name, value: t.value })), cur, { color: "var(--st-anulata)", fmt: fmtWhat(rw, cur) }));
    } else if (!lost) lostKids.push(el("p", { text: "Fișierul nu are o coloană de status, deci venitul pierdut nu se poate separa." }));
    const r = rep.report;
    const cleaned = [
      `${nf0.format(r.kept)} rânduri păstrate din ${nf0.format(r.linesAfterHeader)}`,
      r.empty ? `${nf0.format(r.empty)} goale` : null,
      r.totals ? `${nf0.format(r.totals)} rânduri de total` : null,
      r.duplicates ? `${nf0.format(r.duplicates)} duplicate` : null,
      r.repairedNumbers ? `${nf0.format(r.repairedNumbers)} numere reparate` : null,
      r.invalidDates ? `${nf0.format(r.invalidDates)} date invalide` : null,
    ].filter(Boolean);
    lostKids.push(el("h3", { text: "Ce s-a curățat din fișier" }), el("p", { text: cleaned.join(" · ") + "." }));
    if (rep.month) lostKids.push(el("p", { class: "note-line", text: "Curățarea se referă la tot fișierul, nu doar la luna aleasă." }));
    body.append(section(lost && !hidT.has("lost") ? "Venit pierdut și curățarea datelor" : "Curățarea datelor", ...lostKids));
    body.append(el("p", { class: "report-foot", text: "Toate cifrele sunt calculate de cod, după reguli fixe (fără AI). Monedele nu sunt convertite între ele." }));
  }


  // ------------------------------------------------------------------ comparație între două fișiere
  // Un FULL OUTER JOIN pe valorile comune (client, produs, agent…): ce are fiecare în fișierul 1 și în fișierul 2.
  const cmp = { a: null, b: null, data: null, dim: 0, currency: null };
  const C_A = "var(--cmp-a)", C_B = "var(--series-1)"; // perioada veche (gri) / cea nouă (indigo), contrast ≥ 3:1 în ambele teme

  async function startCompare(file) {
    if (!file || !state.id) return;
    const btn = $("#openCompare span");
    btn.textContent = `Citesc „${file.name}”…`;
    const form = new FormData(); form.append("file", file);
    try {
      const up = await api("/api/upload", { method: "POST", body: form });
      await loadCompare(state.id, up.id, true);
    } catch (e) { alertInline($("#panel"), e.message); }
    finally { btn.textContent = "Compară cu alt fișier"; $("#compareInput").value = ""; }
  }

  async function loadCompare(a, b, push) {
    cmp.a = a; cmp.b = b; cmp.dim = 0;
    $("#start").hidden = true; $("#app").hidden = true; $("#compare").hidden = false; $("#newFileTop").hidden = false;
    if (push) history.pushState({ a, b }, "", `/c/${a}/${b}`);
    $("#cmpBody").replaceChildren(el("span", { class: "loading" }, [el("span", { class: "spinner", "aria-hidden": "true" }), "Compar fișierele…"]));
    window.scrollTo({ top: 0 });
    await refreshCompare();
    $("#cmpTitle").focus?.();
  }

  async function refreshCompare() {
    try {
      const q = new URLSearchParams({ a: cmp.a, b: cmp.b });
      if (cmp.currency !== null) q.set("currency", cmp.currency);
      const res = await postJson(`/api/compare?${q}`, { views: { [cmp.a]: viewFor(cmp.a), [cmp.b]: viewFor(cmp.b) } });
      cmp.data = res.compare; cmp.currency = res.compare.currency;
      renderCompare();
    } catch (e) {
      $("#cmpBody").replaceChildren(emptyState(e.message));
    }
  }

  const signedMoney = (v, cur) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${money(Math.abs(v), cur)}`;
  const signedNum = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf0.format(Math.abs(v))}`;
  const signedPct = (v) => v === null || v === undefined ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf1.format(Math.abs(v))}%`;
  const TAG_CLASS = { nou: "info", "dispărut": "bad", crescut: "good", "scăzut": "warn", egal: "" };

  function renderCompare() {
    const c = cmp.data, [la, lb] = c.labels, cur = c.currency;
    $("#cmpTitle").textContent = `${la} → ${lb}`;
    $("#cmpMeta").textContent = `${c.files[0]}${c.periods[0] ? ` (${c.periods[0]})` : ""} · ${c.files[1]}${c.periods[1] ? ` (${c.periods[1]})` : ""}`;
    const body = $("#cmpBody");
    body.replaceChildren();

    // pe ce se compară: rezumat + tabel coloană cu coloană
    body.append(el("details", { class: "card fold", open: true }, [
      el("summary", {}, el("div", {}, [el("h2", { text: "Pe ce se compară" }), el("p", { class: "sub", style: "margin:0", text: "Ce coloane au ambele fișiere și ce se poate pune alăturat" })])),
      el("div", { class: "fold-body" }, compareSchemaView(c)),
    ]));

    // moneda
    if (c.currencies.length > 1) {
      body.append(el("div", { class: "controls" }, [el("span", { class: "controls-label", text: "Monedă" }),
        el("div", { class: "seg", role: "group", "aria-label": "Monedă" }, c.currencies.map((x) => el("button", {
          type: "button", "aria-pressed": String(x === cur), text: curLabel(x),
          onclick: () => { cmp.currency = x; refreshCompare(); },
        })))]));
    }

    // cifre cheie alăturat
    const kRows = c.kpis.map((k) => {
      const isPct = /%/.test(k.label);
      const f = (v) => v === null ? "—" : isPct ? `${nf1.format(v)}%` : k.money ? nf2.format(v) : nf0.format(v);
      const d = k.diff === null ? "—" : isPct ? `${signedPct(k.diff).replace("%", "")} pp` : k.money ? signedMoney(k.diff, "") : signedNum(k.diff);
      return [k.label, f(k.a), f(k.b), d, isPct ? "—" : signedPct(k.pct)];
    });
    body.append(plainCard("Cifre cheie", c.hasStatus ? "Venitul și valorile medii sunt pe comenzile livrate." : null, tableView(["Indicator", la, lb, "Diferență", "%"], kRows, [1, 2, 3, 4]), "cmp-card"));

    // luni
    if (c.months.length) {
      body.append(plainCard(`${c.hasStatus ? "Venit livrat" : "Valoare"} pe lună (${curLabel(cur)})`, c.sameCalendar ? "Aceleași luni din calendar, în ambele fișiere." : `Ianuarie ${la} lângă ianuarie ${lb}, și tot așa.`, [
        el("ul", { class: "legend cmp-legend" }, [
          el("li", {}, [el("span", { class: "swatch", style: `background:${C_A}` }), la]),
          el("li", {}, [el("span", { class: "swatch", style: `background:${C_B}` }), lb]),
        ]),
        pairColumns(c.months, cur, la, lb),
        withTable(["Luna", la, lb, "Diferență"], c.months.map((m) => [m.label, nf2.format(m.a), nf2.format(m.b), signedMoney(m.b - m.a, "")]), [1, 2, 3]),
      ], "cmp-card"));
    }

    // join pe fiecare coloană comună
    if (c.dimensions.length) {
      const dim = c.dimensions[Math.min(cmp.dim, c.dimensions.length - 1)];
      const seg = el("div", { class: "seg", role: "group", "aria-label": "Compară după" }, c.dimensions.map((d, i) => el("button", {
        type: "button", "aria-pressed": String(d === dim), text: d.name, onclick: () => { cmp.dim = i; renderCompare(); },
      })));
      const tagText = (t) => c.sameCalendar && t === "nou" ? `doar în ${lb}` : c.sameCalendar && t === "dispărut" ? `doar în ${la}` : t;
      const counts = {}; for (const r of dim.rows) counts[r.tag] = (counts[r.tag] || 0) + 1;
      const summary = ["crescut", "scăzut", "nou", "dispărut"].filter((t) => counts[t]).map((t) => c.sameCalendar && (t === "nou" || t === "dispărut") ? `${counts[t]} ${tagText(t)}`
        : `${counts[t]} ${t === "nou" ? (counts[t] === 1 ? "nou" : "noi") : t === "dispărut" ? (counts[t] === 1 ? "dispărut" : "dispăruți") : t}`).join(" · ");
      const rows = dim.rows.map((r) => [
        r.key, nf2.format(r.a), nf2.format(r.b), signedMoney(r.diff, ""), signedPct(r.pct),
        el("span", { class: `pill ${TAG_CLASS[r.tag] || ""}`, text: tagText(r.tag) }),
      ]);
      body.append(plainCard(`După „${dim.name}”`, `${c.hasStatus ? "Venit livrat" : "Valoare"}, ${curLabel(cur)}. ${summary}`, [
        el("div", { class: "controls cmp-dims" }, [el("span", { class: "controls-label", text: "Compară după" }), seg]),
        tableViewNodes([dim.name, la, lb, "Diferență", "%", ""], rows, [1, 2, 3, 4]),
      ], "cmp-card"));
    }

    // întrebări pe comparație
    const input = el("input", { id: "cmpQuestion", type: "text", maxlength: "300", autocomplete: "off", placeholder: "ex. Cât a crescut Hermes Logistics?" });
    const out = el("div", { class: "answer", "aria-live": "polite" });
    const askC = async (q) => {
      out.replaceChildren(el("span", { class: "loading" }, [el("span", { class: "spinner", "aria-hidden": "true" }), "Calculez…"]));
      try {
        const res = await postJson(`/api/compare-ask?a=${cmp.a}&b=${cmp.b}`, { question: q, views: { [cmp.a]: viewFor(cmp.a), [cmp.b]: viewFor(cmp.b) } });
        out.replaceChildren();
        if (!res.answer) { out.append(emptyState(res.error || "Nu pot răspunde la asta.")); return; }
        const a = res.answer;
        const box = el("div", { class: "answer-body" });
        for (const sec of a.sections) {
          box.append(el("p", { class: "answer-title", text: sec.title }));
          if (sec.items.length) box.append(el("ul", { class: "answer-list" }, sec.items.map((t) => el("li", { text: t }))));
        }
        if (a.notes.length) box.append(el("ul", { class: "answer-notes" }, a.notes.map((t) => el("li", { text: t }))));
        out.append(box, el("p", { class: "answer-plan" }, ["Am calculat: ", el("code", { text: a.planText }), " · pe ambele fișiere · plan ales de ", el("span", { class: "pill good", text: "reguli fixe, fără AI" })]));
        if (a.table && a.rows.length) {
          const f = (v) => a.metricIsCount ? nf0.format(v) : nf2.format(v);
          const hasCur = a.rows.some((r) => r.currency);
          out.append(tableView([a.table.group, ...(hasCur ? ["Monedă"] : []), a.table.a, a.table.b, "Diferență", "%"],
            a.rows.map((r) => [r.group, ...(hasCur ? [r.currency] : []), f(r.a), f(r.b), a.metricIsCount ? signedNum(r.diff) : signedMoney(r.diff, ""), signedPct(r.pct)]),
            hasCur ? [2, 3, 4, 5] : [1, 2, 3, 4]));
        }
        // comenzile folosite, separat pe fiecare fișier, cu coloanele lui
        (a.details || []).forEach((x, side) => {
          if (!x.detail || !x.detail.total) return;
          const d = x.detail;
          const foot = el("div", { class: "detail-foot" });
          if (d.total > d.rows.length) foot.append(el("span", { text: `Afișez primele ${nf0.format(d.rows.length)} din ${nf0.format(d.total)}.` }));
          foot.append(el("button", { class: "btn-link", type: "button", text: "Descarcă toate (CSV)", onclick: () => {
            fetch(`/api/compare-ask?a=${cmp.a}&b=${cmp.b}&format=csv&side=${side}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q, views: { [cmp.a]: viewFor(cmp.a), [cmp.b]: viewFor(cmp.b) } }) })
              .then((r) => { if (!r.ok) throw new Error("Nu am putut pregăti fișierul."); return r.blob(); })
              .then((blob) => { const href = URL.createObjectURL(blob); const link = el("a", { href, download: `comenzi-${x.label}.csv` }); document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(href), 2000); })
              .catch((e) => foot.append(el("span", { class: "error-text", text: e.message })));
          } }));
          out.append(el("details", { class: "table-view answer-detail" }, [
            el("summary", { text: `Vezi ${d.total === 1 ? "comanda folosită" : `cele ${nComenzi(d.total)} folosite`} din ${x.label}` }),
            tableView(d.columns, d.rows, [0]), foot,
          ]));
        });
      } catch (e) { out.replaceChildren(emptyState(e.message)); }
    };
    const firstDim = c.dimensions[0]?.name || "client";
    const sug = [`Cât am vândut?`, `Ce ${/client/i.test(firstDim) ? "clienți" : "valori"} noi am?`, "Care e rata de retur?",
      ...(c.dimensions.find((d) => /agent/i.test(d.name)) ? ["Care agent a crescut cel mai mult?"] : []),
      ...(c.dimensions.find((d) => /produs/i.test(d.name)) ? ["Compară vânzările pe produse"] : [])];
    body.append(el("section", { class: "card ask" }, [
      el("h2", { text: "Întreabă ceva despre comparație" }),
      el("p", { class: "sub", style: "margin:0", text: "Întrebarea se calculează pe ambele fișiere, iar rezultatele apar alăturat, cu diferența." }),
      el("form", { class: "ask-form", onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) askC(input.value.trim()); } }, [
        el("label", { class: "visually-hidden", for: "cmpQuestion", text: "Întrebare" }), input,
        el("button", { class: "btn btn-primary", type: "submit", text: "Întreabă" }),
      ]),
      el("div", { class: "chips" }, sug.map((q) => el("button", { class: "chip", type: "button", text: q, onclick: () => { input.value = q; askC(q); } }))),
      out,
    ]));
  }


  /**
   * „Pe ce se compară”, explicat simplu: o propoziție de rezumat, apoi un tabel coloană cu coloană
   * (există în fișierul 1? în fișierul 2? se compară?), apoi ce mai e de știut.
   */
  function compareSchemaView(c) {
    const [la, lb] = c.labels;
    const yes = (t) => el("span", { class: "pill good", text: t });
    const no = (t) => el("span", { class: "pill", text: t });
    const warn = (t) => el("span", { class: "pill warn", text: t });
    const has = (v) => v ? "✓" : "—";
    const rows = [];
    // dată, sumă, status: baza oricărei comparații
    const base = [
      ["Data", "hasDate", "lunile se pun una lângă alta"],
      ["Suma / valoarea", "hasValue", "totaluri, medii, venit"],
      ["Status (livrat, anulat…)", "hasStatus", "livrate, anulări, retururi"],
    ];
    for (const [label, key, what] of base) {
      const a = c.sides?.[0]?.[key], b = c.sides?.[1]?.[key];
      rows.push([label, has(a), has(b), a && b ? yes(`Da — ${what}`) : no(`Nu — lipsește din ${!a && !b ? "ambele" : !a ? la : lb}`)]);
    }
    // coloanele de tip „cine / ce” (client, produs, agent…)
    for (const m of c.matches) {
      const label = m.a === m.b ? m.a : `${m.a} = ${m.b}`;
      const how = m.a === m.b ? "" : m.by === "nume" ? " (nume asemănătoare)" : ` (${m.shared} valori comune)`;
      rows.push([label + how, m.a, m.b, m.shared === 0 ? warn("Da, dar nicio valoare comună") : yes(`Da — pe fiecare ${m.a.toLowerCase()}`)]);
    }
    for (const x of c.onlyA) rows.push([x, x, "—", no(`Nu — există doar în ${la}`)]);
    for (const x of c.onlyB) rows.push([x, "—", x, no(`Nu — există doar în ${lb}`)]);

    const usable = c.matches.filter((m) => m.shared > 0).map((m) => m.a);
    const summary = usable.length
      ? `Se compară totalurile, lunile și, pe rând, fiecare valoare din: ${usable.join(", ")}. Exemplu: pentru fiecare ${usable[0].toLowerCase()} vezi cât are în ${la} și cât în ${lb}.`
      : `Fișierele nu au coloane comune de tip client, produs sau agent, așa că se compară doar totalurile: vânzări, comenzi, anulări și retururi, pe lună.`;
    // ce mai e de știut, în cuvinte simple (fără ce e deja în tabel)
    const extra = c.notes.filter((n) => !/^Doar în |sunt aceeași coloană|nu are nicio valoare comună/.test(n));
    return [
      el("p", { class: "cmp-summary", text: summary }),
      tableViewNodes(["Coloană", la, lb, "Se compară?"], rows, []),
      extra.length ? el("ul", { class: "answer-notes" }, extra.map((t) => el("li", { text: t }))) : null,
    ];
  }

  /** Ca tableView, dar celulele pot fi și elemente (ex. eticheta „nou”). */
  function tableViewNodes(cols, rows, numCols = []) {
    return el("div", { class: "table-scroll cmp-scroll" }, el("table", { class: "data" }, [
      el("thead", {}, el("tr", {}, cols.map((c, i) => el("th", { class: numCols.includes(i) ? "num" : "", scope: "col", text: c })))),
      el("tbody", {}, rows.map((r) => el("tr", {}, r.map((v, i) => el("td", { class: numCols.includes(i) ? "num" : "" }, typeof v === "object" ? v : String(v ?? "—")))))),
    ]));
  }

  /** Coloane perechi pe luni: perioada veche (gri) lângă cea nouă (indigo). */
  function pairColumns(months, cur, la, lb) {
    return responsive((W, H) => {
      const L = 48, R = 8, T = 16, B = 34;
      const { max, step } = niceScale(Math.max(...months.flatMap((m) => [m.a, m.b]), 0));
      const band = (W - L - R) / months.length, bw = Math.min(18, band * 0.36);
      const y = (v) => T + (H - T - B) * (1 - v / (max || 1));
      const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": `Comparație pe luni: ${la} față de ${lb}` });
      for (let v = 0; v <= max + 1e-9; v += step) { root.append(svg("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v === 0 ? "baseline" : "gridline" })); root.append(svgText(L - 8, y(v) + 4, compact(v), "axis-text", "end")); }
      const every = band < 34 ? Math.ceil(34 / band) : 1;
      months.forEach((m, i) => {
        const cx = L + band * i + band / 2;
        [[m.a, C_A, -1], [m.b, C_B, 1]].forEach(([v, color, side]) => {
          const h = Math.max(0, y(0) - y(v)), x = side < 0 ? cx - bw - 1 : cx + 1;
          if (h > 0.5) root.append(svg("rect", { x, y: y(0) - h, width: bw, height: h, rx: Math.min(3, bw / 2), fill: color }));
        });
        if (i % every === 0) root.append(svgText(cx, H - B + 18, m.label.slice(0, 3) + ".", "axis-text", "middle"));
        const hit = svg("rect", { x: L + band * i, y: T, width: band, height: H - T - B, class: "hit", tabindex: 0, "aria-label": `${m.label}: ${la} ${money(m.a, cur)}, ${lb} ${money(m.b, cur)}` });
        const tipText = `${la}: ${money(m.a, cur)} · ${lb}: ${money(m.b, cur)}`;
        hit.addEventListener("pointermove", (e) => showTip(e, tipText, m.label));
        hit.addEventListener("focus", () => { const r = hit.getBoundingClientRect(); showTip({ clientX: r.left + r.width / 2, clientY: r.top + 20, target: hit }, tipText, m.label); });
        hit.addEventListener("pointerleave", hideTip); hit.addEventListener("blur", hideTip);
        root.append(hit);
      });
      return root;
    }, (w) => (w < 480 ? 240 : 300));
  }

  // ------------------------------------------------------------------ întrebări
  function renderSuggestions() {
    $("#suggestions").replaceChildren(...state.analysis.suggestions.map((q) => el("button", {
      class: "chip", type: "button", text: q, onclick: () => { $("#question").value = q; ask(q); },
    })));
  }

  async function ask(question) {
    const out = $("#answer");
    out.replaceChildren(el("span", { class: "loading" }, [el("span", { class: "spinner", "aria-hidden": "true" }), "Calculez…"]));
    try {
      const res = await postJson(`/api/ask?id=${encodeURIComponent(state.id)}`, { question, view: viewFor(state.id) });
      out.replaceChildren();
      if (res.error || !res.answer) {
        out.append(emptyState(res.error || "Nu pot răspunde la asta din acest fișier."));
        return;
      }
      const a = res.answer;
      // răspunsul schematic: titlu + puncte pe fiecare secțiune, apoi notele mărunte
      if (Array.isArray(a.sections) && a.sections.length) {
        const box = el("div", { class: "answer-body" });
        for (const sec of a.sections) {
          box.append(el("p", { class: "answer-title", text: sec.title }));
          if (sec.items.length) box.append(el("ul", { class: "answer-list" }, sec.items.map((t) => el("li", { text: t }))));
        }
        if (a.notes && a.notes.length) box.append(el("ul", { class: "answer-notes" }, a.notes.map((t) => el("li", { text: t }))));
        out.append(box);
      } else {
        out.append(el("p", { class: "answer-text", text: a.text }));
      }
      const fv = state.analysis.view;
      if (fv && fv.active) out.append(el("p", { class: "note-line", text: `Calculat doar pe datele filtrate: ${filterText(fv.filters)}.` }));
      if (fv && fv.excluded && fv.excluded.length) out.append(el("p", { class: "note-line", text: `Fără ${fv.excluded.length === 1 ? "linia" : "liniile"} ${andList(fv.excluded.map(String))}, ${fv.excluded.length === 1 ? "scoasă" : "scoase"} de tine dintr-un ID duplicat.` }));
      out.append(el("p", { class: "answer-plan" }, [
        "Am calculat: ", el("code", { text: a.planText }), ` · ${nf0.format(a.matched)} rânduri folosite · plan ales de `,
        el("span", { class: `pill ${res.source === "model" ? "info" : "good"}`, text: res.source === "model" ? "model AI" : "reguli fixe, fără AI" }),
      ]));
      // tabelul rezumat doar când adaugă ceva: grupe (clienți, luni…), nu când repetă totalul de mai sus
      if (a.rows.some((r) => r.group !== "Total")) {
        const isCount = res.plan && (res.plan.metric === "count" || res.plan.metric === "distinct");
        const t = a.table || { group: "Grup", result: "Rezultat", count: "Comenzi" };
        const hasCur = a.rows.some((r) => r.currency);
        // pentru numărători, coloana „comenzi” ar fi identică cu rezultatul, deci e omisă
        const headers = [t.group || "Grup", ...(hasCur ? ["Monedă"] : []), t.result, ...(isCount ? [] : [t.count])];
        const rowsData = a.rows.map((r) => [r.group, ...(hasCur ? [r.currency || "—"] : []),
          isCount ? nf0.format(r.value) : nf2.format(r.value), ...(isCount ? [] : [nf0.format(r.count)])]);
        const numIdx = headers.map((_, i) => i).filter((i) => i >= (hasCur ? 2 : 1));
        out.append(tableView(headers, rowsData, numIdx));
      }
      // comenzile din spatele răspunsului, cu coloanele fișierului urcat, valorile exact ca în fișier
      if (a.detail && a.detail.total > 0) {
        const d = a.detail;
        const label = `Vezi ${d.total === 1 ? "comanda folosită" : `cele ${nComenzi(d.total)} folosite`}`;
        const hid = hiddenColumnNames();
        const keep = d.columns.map((c, i) => i).filter((i) => !hid.has(d.columns[i]));
        const body = [tableView(keep.map((i) => d.columns[i]), d.rows.map((r) => keep.map((i) => r[i])), [0])];
        const foot = el("div", { class: "detail-foot" });
        if (d.total > d.rows.length) foot.append(el("span", { text: `Afișez primele ${nf0.format(d.rows.length)} din ${nf0.format(d.total)}.` }));
        foot.append(el("button", { class: "btn-link", type: "button", text: "Descarcă toate (CSV)", onclick: () => downloadDetail(question, foot) }));
        body.push(foot);
        out.append(el("details", { class: "table-view answer-detail" }, [el("summary", { text: label }), ...body]));
      }
    } catch (e) {
      out.replaceChildren(emptyState(e.message));
    }
  }

  async function downloadDetail(question, foot) {
    try {
      const r = await fetch(`/api/ask?id=${encodeURIComponent(state.id)}&format=csv`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, view: viewFor(state.id) }) });
      if (!r.ok) throw new Error("Nu am putut pregăti fișierul.");
      const url = URL.createObjectURL(await r.blob());
      const link = el("a", { href: url, download: "comenzi-folosite.csv" });
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { foot.append(el("span", { class: "error-text", text: e.message })); }
  }

  // ------------------------------------------------------------------ evenimente
  async function loadExamples() {
    try {
      const { examples } = await api("/api/examples");
      $("#examples").replaceChildren(...examples.map((ex) => el("button", {
        class: "example-btn", type: "button", onclick: () => uploadExample(ex.file), "aria-label": `Încearcă exemplul ${ex.label}`,
      }, [el("span", { html: ICON.file, "aria-hidden": "true" }), ex.label])));
      // comparația demo: aceeași firmă, 2025 față de 2026 (ca să se poată încerca fără fișiere proprii)
      const has = (f) => examples.some((e) => e.file === f);
      if (has("vanzari_2025.csv") && has("vanzari_2026.csv")) {
        $("#examples").append(el("button", { class: "example-btn example-compare", type: "button", onclick: compareDemo }, [
          el("span", { "aria-hidden": "true", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/></svg>' }),
          "Încearcă o comparație: 2025 → 2026",
        ]));
      }
    } catch { /* fără exemple */ }
  }

  $("#fileInput").addEventListener("change", (e) => uploadFile(e.target.files[0]));
  const dz = $("#dropzone");
  ["dragenter", "dragover"].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((t) => dz.addEventListener(t, () => dz.classList.remove("is-over")));
  dz.addEventListener("drop", (e) => { e.preventDefault(); uploadFile(e.dataTransfer.files[0]); });
  $("#newFile").addEventListener("click", resetToStart);
  $("#newFileTop").addEventListener("click", resetToStart);
  $("#askForm").addEventListener("submit", (e) => { e.preventDefault(); const q = $("#question").value.trim(); if (q) ask(q); });
  // ------------------------------------------------------------------ temă (deschisă / închisă)
  const root = document.documentElement;
  const syncThemeButton = () => {
    const dark = root.getAttribute("data-theme") === "dark";
    const b = $("#themeToggle");
    b.setAttribute("aria-pressed", String(dark));
    b.setAttribute("aria-label", dark ? "Temă deschisă" : "Temă închisă");
  };
  // graficele folosesc variabile CSS, deci își schimbă singure culorile — nu e nevoie să le redesenăm
  $("#themeToggle").addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("claritate-theme", next); } catch { /* fără stocare: tema ține până la reîncărcare */ }
    syncThemeButton();
  });
  // fără alegere salvată, tema urmează setarea dispozitivului și când aceasta se schimbă
  try {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      let saved = null; try { saved = localStorage.getItem("claritate-theme"); } catch { /* */ }
      if (saved) return;
      root.setAttribute("data-theme", e.matches ? "dark" : "light"); syncThemeButton();
    });
  } catch { /* browsere vechi */ }
  syncThemeButton();
  // raportul se tipărește mereu pe fond alb, indiferent de temă
  let themeBeforePrint = null;
  window.addEventListener("beforeprint", () => { themeBeforePrint = root.getAttribute("data-theme"); root.setAttribute("data-theme", "light"); });
  window.addEventListener("afterprint", () => { if (themeBeforePrint) root.setAttribute("data-theme", themeBeforePrint); });

  $("#openReport").addEventListener("click", () => openReport());
  $("#openCompare").addEventListener("click", () => $("#compareInput").click());
  $("#compareInput").addEventListener("change", (e) => startCompare(e.target.files[0]));
  $("#cmpBack").addEventListener("click", () => { $("#compare").hidden = true; history.pushState({ id: cmp.a }, "", `/d/${cmp.a}`); loadById(cmp.a); });
  $("#cmpReport").addEventListener("click", openCompareReport);
  $("#cmpCopy").addEventListener("click", async () => {
    const label = $("#cmpCopy span"), url = `${location.origin}/c/${cmp.a}/${cmp.b}`;
    try { await navigator.clipboard.writeText(url); label.textContent = "Link copiat"; } catch { label.textContent = url; }
    setTimeout(() => { label.textContent = "Copiază linkul"; }, 2500);
  });
  // „Filtre și afișare”: deschide sau închide panoul de sub butoane (în pagină, nu peste conținut)
  $("#filterToggle").addEventListener("click", () => {
    filtersOpen = !filtersOpen;
    $("#filterToggle").setAttribute("aria-expanded", String(filtersOpen));
    $("#filterBar").hidden = !filtersOpen;
  });
  // „Personalizează” se închide la un click în afara lui și la Escape (focusul revine pe buton)
  // composedPath: drumul de la începutul click-ului; butoanele din panou se redesenează (și ies din pagină)
  // înainte ca click-ul să ajungă aici, deci `contains(e.target)` le-ar socoti „în afară”
  document.addEventListener("click", (e) => {
    const p = $("#personalize");
    if (p.open && !e.composedPath().includes(p)) p.open = false;
  });
  $("#personalize").addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#personalize").open) { $("#personalize").open = false; $("#personalize summary").focus(); }
  });
  $("#reportClose").addEventListener("click", closeReport);
  $("#reportPrint").addEventListener("click", () => window.print());
  $("#reportMonth").addEventListener("change", (e) => openReport(e.target.value));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#report").hidden) closeReport(); });
  $("#copyLink").addEventListener("click", async () => {
    const url = `${location.origin}/d/${state.id}`;
    const label = $("#copyLink span");
    try { await navigator.clipboard.writeText(url); label.textContent = "Link copiat"; }
    catch { label.textContent = url; }
    setTimeout(() => { label.textContent = "Copiază linkul"; }, 2500);
  });
  window.addEventListener("popstate", () => {
    const c = location.pathname.match(/^\/c\/([a-z0-9]+)\/([a-z0-9]+)/);
    if (c) return void loadCompare(c[1], c[2], false);
    $("#compare").hidden = true;
    const m = location.pathname.match(/^\/d\/([a-z0-9]+)/);
    if (m) loadById(m[1]); else { $("#app").hidden = true; $("#start").hidden = false; $("#newFileTop").hidden = true; }
  });

  loadExamples();
  const c0 = location.pathname.match(/^\/c\/([a-z0-9]+)\/([a-z0-9]+)/);
  const m = location.pathname.match(/^\/d\/([a-z0-9]+)/);
  if (c0) loadCompare(c0[1], c0[2], false);
  else if (m) loadById(m[1]);
})();
