"use strict";
/* ============ Utilitaires ============ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'");
const uid = () => "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const frDate = iso => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return d && m && y ? `${d}/${m}/${y}` : iso; };
const frDateTime = ts => { const d = new Date(ts); return d.toLocaleDateString("fr-FR") + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); };
const short = (s, n = 70) => { s = String(s || "").trim().replace(/\s+/g, " "); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const pref = { get(k) { try { return localStorage.getItem("at5p." + k) || ""; } catch (e) { return ""; } }, set(k, v) { try { localStorage.setItem("at5p." + k, v); } catch (e) { } } };
function getPath(o, p) { return p.split(".").reduce((a, k) => (a == null ? a : a[k]), o); }
function setPath(o, p, v) { const ks = p.split("."); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; }
function toast(msg, ms = 2600) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), ms); }
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

/* ============ Stockage (IndexedDB, repli mémoire) ============ */
const DB = {
  db: null, mem: {},
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open("analyse-at-5p", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("d", { keyPath: "id" });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { this.db = null; }
  },
  req(mode, fn) { return new Promise((res, rej) => { const r = fn(this.db.transaction("d", mode).objectStore("d")); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async all() { if (!this.db) return Object.values(this.mem); try { return await this.req("readonly", s => s.getAll()); } catch (e) { return Object.values(this.mem); } },
  async get(id) { if (!this.db) return this.mem[id]; return this.req("readonly", s => s.get(id)); },
  async putRaw(o) { if (!this.db) { this.mem[o.id] = o; return; } return this.req("readwrite", s => s.put(o)); },
  async put(o) { const c = JSON.parse(JSON.stringify(o)); if (!this.db) { this.mem[o.id] = c; return; } return this.req("readwrite", s => s.put(c)); },
  async del(id) { if (!this.db) { delete this.mem[id]; return; } return this.req("readwrite", s => s.delete(id)); }
};

/* ============ Modèle ============ */
const ROLES = [["VIC", "Victime"], ["DIR", "Membre de la direction"], ["CPR", "Membre CPR"], ["RP", "RP"]];
function newDossier() {
  return {
    id: uid(), created: Date.now(), updated: Date.now(),
    etab: pref.get("etab"), victime: "", dateAcc: "", heureAcc: "",
    sst: "", app15: "", transport: "", transportMode: [], contrat: [], anciennete: "", lesions: "",
    recit: "", indiv: "", tache: "", meth: "", mat: "", milieu: "",
    photos: [], themes: {},
    fait: "", branches: [{ steps: [{ a: "", cat: "", sid: "" }], root: false }],
    exist: "", actions: [],
    dateAn: todayISO(), sig: { VIC: { name: "" }, DIR: { name: "" }, CPR: { name: "" }, RP: { name: "" } }, autres: []
  };
}
function contentHash(d) { const c = Object.assign({}, d); delete c.sig; delete c.autres; delete c.updated; delete c.themes; return hash(JSON.stringify(c)); }
function allSigs(d) { return ROLES.map(([k, l]) => ({ key: k, label: l, s: d.sig[k] })).concat(d.autres.map((s, i) => ({ key: "AUT" + i, label: "Autre", s }))); }

/* ============ Moteur de suggestions ============ */
const CAUSES = {}; const MEASURES = [];
KB.themes.forEach(th => {
  th.causes.forEach(([id, cat, d, t, next]) => CAUSES[id] = { id, cat, d, t, next: next || [], theme: th.id });
  th.measures.forEach(([lvl, t, f]) => MEASURES.push({ lvl, t, for: f, theme: th.id }));
});
KB.gen.causes.forEach(([id, cat, d, t, next]) => CAUSES[id] = { id, cat, d, t, next: next || [], theme: "gen" });
KB.gen.measures.forEach(([lvl, t, f]) => MEASURES.push({ lvl, t, for: f, theme: "gen" }));
const words = s => new Set(norm(s).split(/[^a-z0-9]+/).filter(w => w.length >= 5));

function contextText(d) {
  return [d.recit, d.lesions, d.indiv, d.tache, d.meth, d.mat, d.milieu, d.fait, ...d.branches.flatMap(b => b.steps.map(s => s.a))].join("\n");
}
function themeScores(d) {
  const ctx = norm(contextText(d)); const out = {};
  KB.themes.forEach(th => { th.re.lastIndex = 0; const m = ctx.match(th.re); out[th.id] = m ? m.length : 0; });
  return out;
}
function activeThemes(d) {
  const sc = themeScores(d);
  return KB.themes.filter(th => d.themes[th.id] === true || (sc[th.id] > 0 && d.themes[th.id] !== false)).map(th => th.id);
}
function usedSet(d) {
  const u = new Set(); d.branches.forEach(b => b.steps.forEach(s => { if (s.a.trim()) u.add(norm(s.a.trim())); if (s.sid) u.add("#" + s.sid); })); return u;
}
function suggestFor(d, bi) {
  const br = d.branches[bi]; const steps = br.steps;
  let k = steps.length; if (steps.length && !steps[steps.length - 1].a.trim()) k = steps.length - 1;
  const prev = k > 0 ? steps[k - 1] : { a: d.fait, sid: "" };
  const target = Math.min(3, k + 1);
  const act = new Set(activeThemes(d)); const used = usedSet(d); const tsc = themeScores(d);
  const pw = words(prev.a + " " + (k === 0 ? d.recit : ""));
  const sc = [];
  Object.values(CAUSES).forEach(c => {
    if (used.has("#" + c.id) || used.has(norm(c.t))) return;
    let s = -99;
    if (c.theme === "gen") s = 1.5 - Math.abs(c.d - target) - (k === 0 ? 2 : 0);
    else if (act.has(c.theme)) s = 4 - Math.abs(c.d - target) * 1.5 + Math.min(3, tsc[c.theme] || (d.themes[c.theme] ? 2 : 0)) * 0.8;
    if (prev.sid && CAUSES[prev.sid] && CAUSES[prev.sid].next.includes(c.id)) s = Math.max(s, 0) + 10;
    if (s < -50) return;
    words(c.t).forEach(w => { if (pw.has(w)) s += 1.2; });
    sc.push([s, c]);
  });
  sc.sort((a, b) => b[0] - a[0]);
  return { k, prev, list: sc.slice(0, 8).map(x => x[1]) };
}
function pisteIdeas(d) {
  const act = new Set(activeThemes(d)); const used = usedSet(d);
  const tsc = themeScores(d); const w = id => (d.themes[id] ? 3 : 0) + Math.min(4, tsc[id] || 0);
  const ctx = words(contextText(d));
  const sc = Object.values(CAUSES).filter(c => act.has(c.theme) && c.d === 1 && !used.has("#" + c.id) && !used.has(norm(c.t)))
    .map(c => { let s = w(c.theme); words(c.t).forEach(x => { if (ctx.has(x)) s += 2; }); return [s, c]; })
    .sort((a, b) => b[0] - a[0]);
  const per = {}; const out = [];
  for (const [, c] of sc) { per[c.theme] = (per[c.theme] || 0) + 1; if (per[c.theme] <= 3) out.push(c); if (out.length >= 8) break; }
  return out;
}
function coachTips(d, bi) {
  const br = d.branches[bi]; const tips = [];
  const filled = br.steps.filter(s => s.a.trim());
  const last = filled[filled.length - 1];
  if (!last) return tips;
  const a = norm(last.a);
  KB.coach.forEach(c => { if (c.re.test(a)) tips.push(c.tip); });
  if (last.a.trim().length < 12) tips.push("Réponse très courte : décrivez un fait précis et vérifiable (qui, quoi, où, comment).");
  const isOrg = (last.cat === "O") || /(organis|planning|procedure|budget|duerp|effectif|formation|encadrement|consigne|maintenance)/.test(a);
  if (filled.length >= 3 && isOrg && !br.root) tips.push("Cette réponse touche à l’organisation : si une action concrète peut la traiter durablement, c’est probablement une cause racine → « Marquer comme cause racine ».");
  if (filled.length >= 5) tips.push("Au-delà de 5 « pourquoi », vérifiez que vous restez dans ce que l’établissement peut maîtriser.");
  if (filled.length === 1 && d.branches.length === 1) tips.push("Un accident a rarement une seule cause : pensez à ouvrir d’autres pistes (individu, tâche, méthode, matériel, milieu, organisation).");
  return tips;
}
function suggestMeasures(d) {
  const sids = new Set(), roots = new Set();
  d.branches.forEach(b => { b.steps.forEach(s => s.sid && sids.add(s.sid)); const f = b.steps.filter(s => s.a.trim()); const l = f[f.length - 1]; if (l && l.sid) roots.add(l.sid); });
  const act = new Set(activeThemes(d));
  const have = new Set(d.actions.map(a => norm(a.action)));
  const rootWords = words(d.branches.map(b => { const f = b.steps.filter(s => s.a.trim()); return f.length ? f[f.length - 1].a : ""; }).join(" "));
  const sc = [];
  MEASURES.forEach(m => {
    if (have.has(norm(m.t))) return;
    let s = 0; let why = "";
    m.for.forEach(id => { if (roots.has(id)) { s += 8; why = "cause racine"; } else if (sids.has(id)) { s += 4; why = why || "cause identifiée"; } });
    if (act.has(m.theme)) { s += 2; why = why || "type d’accident"; }
    words(m.t).forEach(w => { if (rootWords.has(w)) s += 1; });
    if (s > 0) sc.push({ m, s, why });
  });
  sc.sort((a, b) => b.s - a.s || a.m.lvl - b.m.lvl);
  return sc.slice(0, 12);
}
function proposeFait(d) {
  const qui = d.victime ? d.victime.trim() : "Le/la salarié(e)";
  const les = d.lesions ? ` (${d.lesions.trim().replace(/\.$/, "")})` : "";
  const quoi = d.tache ? ` lors de : ${short(d.tache.split("\n")[0], 120).replace(/\.$/, "")}` : "";
  const quand = d.dateAcc ? ` le ${frDate(d.dateAcc)}${d.heureAcc ? " vers " + d.heureAcc : ""}` : "";
  return `${qui} s’est blessé(e)${les}${quoi}${quand}.`;
}

/* ============ Application ============ */
let S = null; let step = 0; let saveTimer = null;
const STEPS = [
  { id: "info", label: "Accident", render: renderInfo },
  { id: "recit", label: "Récit", render: renderRecit },
  { id: "situ", label: "Situation", render: renderSitu },
  { id: "photos", label: "Photos", render: renderPhotos },
  { id: "p5", label: "Analyse 5P", render: render5P },
  { id: "mes", label: "Mesures", render: renderMesures },
  { id: "sig", label: "Signatures", render: renderSign },
  { id: "exp", label: "Document", render: renderExport }
];

function touch() {
  S.updated = Date.now();
  $("#saveState").textContent = "…";
  clearTimeout(saveTimer);
  const cur = S;
  saveTimer = setTimeout(async () => {
    try { await DB.put(cur); $("#saveState").textContent = "Enregistré"; } catch (e) { $("#saveState").textContent = "⚠ Non enregistré"; toast("Enregistrement impossible : sauvegardez le dossier (.json) depuis l’étape Document."); }
  }, 400);
}
function go(i) { step = Math.max(0, Math.min(STEPS.length - 1, i)); render(); window.scrollTo(0, 0); }

function render() {
  const app = $("#app");
  if (!S) { $("#steps").innerHTML = ""; $("#bottom").hidden = true; $("#saveState").textContent = ""; renderHome(); return; }
  $("#bottom").hidden = false;
  $("#steps").innerHTML = STEPS.map((s, i) => `<button class="pill ${i === step ? "on" : ""}" data-go="${i}"><span class="n">${i + 1}</span>${s.label}</button>`).join("");
  const on = $("#steps .on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
  app.innerHTML = `<h1>${STEPS[step].label === "Analyse 5P" ? "Recherche des causes — méthode des 5 Pourquoi" : esc(stepTitle(step))}</h1>` + STEPS[step].render();
  $("#prevBtn").disabled = step === 0;
  $("#nextBtn").textContent = step === STEPS.length - 1 ? "Terminé" : "Suivant →";
  afterRender();
}
function stepTitle(i) {
  return ["Informations sur l’accident", "Récit de l’accident", "Description de la situation de travail", "Schéma, croquis, photos", "", "Mesures de prévention", "Personnes présentes et signatures", "Générer le document"][i];
}
function afterRender() {
  $$("textarea").forEach(autoGrow);
}
function autoGrow(t) { t.style.height = "auto"; t.style.height = Math.max(t.scrollHeight + 2, 64) + "px"; }

/* ---------- Champs ---------- */
const SPELL = 'spellcheck="true" lang="fr" autocapitalize="sentences" autocorrect="on"';
function field(label, path, opts = {}) {
  const v = getPath(S, path) ?? "";
  const ph = opts.ph ? ` placeholder="${esc(opts.ph)}"` : "";
  const live = opts.live ? ` data-live="${opts.live}"` : "";
  const inp = opts.area
    ? `<textarea data-f="${path}"${ph}${live} rows="${opts.rows || 3}" ${SPELL}>${esc(v)}</textarea>`
    : `<input type="${opts.type || "text"}" data-f="${path}" value="${esc(v)}"${ph}${live}${opts.list ? ` list="${opts.list}"` : ""}${(opts.type || "text") === "text" ? " " + SPELL : ""}>`;
  return `<label class="fld"><span class="lbl">${label}</span>${inp}${opts.hint ? `<span class="hint">${opts.hint}</span>` : ""}</label>`;
}
function choice(label, path, options, multi = false) {
  const v = getPath(S, path);
  const btn = ([val, txt]) => { const on = multi ? v.includes(val) : v === val; return `<button type="button" class="opt ${on ? "on" : ""}" data-${multi ? "toggle" : "set"}="${path}" data-v="${val}">${on ? "☑" : "☐"} ${txt}</button>`; };
  return `<div class="fld"><span class="lbl">${label}</span><div class="opts">${options.map(btn).join("")}</div></div>`;
}
function helpList(items) { return `<details class="help"><summary>Questions à se poser</summary><ul>${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></details>`; }

/* ---------- Accueil ---------- */
async function renderHome() {
  const list = (await DB.all()).filter(d => !String(d.id).startsWith("__")).sort((a, b) => b.updated - a.updated);
  Folder.count = list.length;
  $("#app").innerHTML = `
  <section class="hero">
    <div class="hero-head">
      <div>
        <span class="eyebrow">Prévention · Santé et sécurité au travail</span>
        <h1 class="hero-title">Analyse des accidents du travail</h1>
        <span class="hero-sub">Comprendre les causes pour éviter qu’un accident se reproduise</span>
      </div>
      <img class="hero-logo" src="${document.getElementById("brandLogo").src}" alt="Adapei-Aria de Vendée – Agir ensemble face au handicap">
    </div>
    <p>Recueil des faits, analyse des causes par la méthode des 5 Pourquoi avec suggestions, plan d’actions, signatures sur écran tactile et génération du formulaire HSE/FO/010 au format Word.</p>
    <div class="row"><button class="primary" id="newBtn">＋ Nouvelle analyse</button><label class="btn">Importer une fiche ou déclaration (.pdf)<input type="file" accept=".pdf,application/pdf" id="pdfHome" hidden></label><label class="btn">Importer un dossier (.json)<input type="file" accept=".json,application/json" id="importHome" hidden></label></div>
  </section>
  <h2>Dossiers enregistrés sur cet appareil</h2>
  ${list.length ? `<div class="cards">${list.map(d => `
    <div class="card dos">
      <div class="grow" data-open="${d.id}">
        <strong>${esc(d.victime || "Victime non renseignée")}</strong>
        <span class="muted">${d.dateAcc ? "Accident du " + frDate(d.dateAcc) : "Date non renseignée"}${d.etab ? " · " + esc(d.etab) : ""}</span>
        <span class="muted small">Modifié le ${frDateTime(d.updated)} · ${allSigs(d).filter(x => x.s && x.s.img).length} signature(s)</span>
      </div>
      <button class="ghost" data-open="${d.id}">Ouvrir</button>
      <button class="ghost danger" data-del="${d.id}" title="Supprimer">🗑</button>
    </div>`).join("")}</div>` : `<p class="muted">Aucun dossier pour l’instant.</p>`}
  ${storageBox(list.length)}`;
}

/* ---------- Étape 1 ---------- */
function renderInfo() {
  return `<div class="tipbox"><strong>Vous avez déjà une fiche ou déclaration PDF ?</strong> <label class="btn small">Importer les informations du PDF<input type="file" accept=".pdf,application/pdf" id="pdfCurrent" hidden></label><span class="hint">Les champs trouvés seront affichés pour vérification avant d’être ajoutés à ce dossier.</span></div><div class="grid2">
    ${field("Nom de l’établissement", "etab", { ph: "Ex. : Foyer de …" })}
    ${field("Nom / Prénom de la victime", "victime")}
    ${field("Date de l’accident", "dateAcc", { type: "date" })}
    ${field("Heure", "heureAcc", { type: "time" })}
  </div>
  <div class="card">
    ${choice("Intervention d’un salarié SST", "sst", [["oui", "Oui"], ["non", "Non"]])}
    ${choice("Appel effectué au 15", "app15", [["oui", "Oui"], ["non", "Non"]])}
    ${choice("Salarié transporté", "transport", [["non", "Non"], ["oui", "Oui"]])}
    ${S.transport === "oui" ? choice("Transporté par", "transportMode", [["samu", "SAMU"], ["pompiers", "Pompiers"]], true) : ""}
  </div>
  <div class="card">
    ${choice("Statut", "contrat", [["CDI", "CDI"], ["CDD", "CDD"], ["TH", "TH"], ["STAG", "Stagiaire"], ["EXT", "Intervenant extérieur"]], true)}
    ${field("Ancienneté", "anciennete", { ph: "Ex. : 3 ans au poste" })}
  </div>`;
}
/* ---------- Étape 2 ---------- */
function renderRecit() {
  const sc = themeScores(S);
  return `
  <div class="tipbox">Décrivez les <b>faits</b>, rien que les faits, sans jugement ni interprétation : <b>qui</b>, <b>quoi</b>, <b>où</b>, <b>quand</b>, <b>comment</b>. Interrogez la victime et les témoins le plus tôt possible.</div>
  ${field("Récit de l’accident / Que s’est-il passé ?", "recit", { area: true, rows: 8, live: "recit", ph: "Ex. : Le 12/03 vers 7h15, en sortant de la salle de bain de la chambre 4 avec le linge sale, Mme X a glissé sur le sol mouillé…" })}
  <div id="recitCoach"></div>
  ${field("Siège et nature des lésions", "lesions", { ph: "Ex. : Poignet droit — entorse" })}
  <div class="chips small"><span class="muted">Siège :</span>${KB.lesions.siege.map(s => `<button class="chip" data-addto="lesions" data-v="${esc(s)}">${esc(s)}</button>`).join("")}</div>
  <div class="chips small"><span class="muted">Nature :</span>${KB.lesions.nature.map(s => `<button class="chip" data-addto="lesions" data-v="${esc(s)}">${esc(s)}</button>`).join("")}</div>
  <div class="card" id="themesBox">${themesBox(sc)}</div>`;
}
function themesBox(sc) {
  sc = sc || themeScores(S);
  const act = new Set(activeThemes(S));
  return `<span class="lbl">Type(s) d’accident <span class="muted">— détecté(s) automatiquement, modifiables. Ils orientent les suggestions.</span></span>
  <div class="chips">${KB.themes.map(th => `<button class="chip ${act.has(th.id) ? "on" : ""}" data-theme="${th.id}">${act.has(th.id) ? "✓ " : ""}${th.label}${sc[th.id] && S.themes[th.id] !== false ? "" : ""}</button>`).join("")}</div>`;
}
function recitCoach() {
  const a = norm(S.recit); const tips = [];
  if (S.recit.trim() && S.recit.trim().length < 80) tips.push("Récit un peu court : précisez le lieu exact, l’heure, ce que faisait la personne juste avant, le matériel utilisé.");
  KB.coach.slice(0, 2).forEach(c => { if (c.re.test(a)) tips.push("Le récit contient un jugement : restez sur les faits observables. Les causes seront recherchées à l’étape « Analyse 5P »."); });
  return tips.map(t => `<div class="coach">💡 ${t}</div>`).join("");
}
/* ---------- Étape 3 ---------- */
function renderSitu() {
  const f = [["indiv", "Description des individus en cause", "Compétence des personnes, formation, capacités, comportement"],
  ["tache", "Tâche ou activité réalisée au moment de l’accident", ""],
  ["meth", "Méthode utilisée", "Détailler la méthode utilisée pour réaliser la tâche au moment de l’accident"],
  ["mat", "Matériel utilisé", "Outils, produits, matières, équipements…"],
  ["milieu", "Milieu", "Locaux, ergonomie du poste, bruit, éclairage, état des sols…"]];
  return `<div class="tipbox">Ces cinq rubriques (Individu, Tâche, Méthode, Matériel, Milieu) servent de base à la recherche des causes. Plus elles sont précises, plus les suggestions de l’analyse seront pertinentes.</div>` +
    f.map(([k, l, h]) => `<div class="card">${field(l, k, { area: true, rows: 3, hint: h })}${helpList(KB.fieldHelp[k])}</div>`).join("");
}
/* ---------- Étape 4 ---------- */
function renderPhotos() {
  return `<div class="row">
    <label class="btn primary">📷 Ajouter des photos<input type="file" accept="image/*" multiple id="photoIn" hidden></label>
    <button class="btn" id="sketchBtn">✏️ Faire un croquis</button></div>
  <div class="photos">${S.photos.map((p, i) => `<div class="photo"><img src="${p.data}" alt="Photo ${i + 1}">
    <input ${SPELL} type="text" data-f="photos.${i}.caption" value="${esc(p.caption || "")}" placeholder="Légende (facultatif)">
    <div class="row"><button class="ghost small" data-pmove="${i}" data-d="-1" ${i === 0 ? "disabled" : ""}>←</button><button class="ghost small" data-pmove="${i}" data-d="1" ${i === S.photos.length - 1 ? "disabled" : ""}>→</button><button class="ghost danger small" data-pdel="${i}">Supprimer</button></div></div>`).join("")}</div>
  ${S.photos.length ? "" : `<p class="muted">Aucune image. Photos du lieu, du matériel en cause, ou croquis de la situation.</p>`}`;
}
/* ---------- Étape 5 : 5P ---------- */
function render5P() {
  const ideas = pisteIdeas(S);
  return `
  <div class="tipbox">Partez du <b>fait</b> (l’accident) et demandez « <b>Pourquoi ?</b> » autant de fois que nécessaire (environ 5). Chaque réponse doit être un <b>fait vérifié</b>. Arrêtez-vous quand vous atteignez une cause sur laquelle on peut agir durablement : la <b>cause racine</b>. Ouvrez une <b>piste</b> par cause différente.</div>
  <div class="card">
    ${field("Fait étudié (l’accident)", "fait", { area: true, rows: 2, live: "p5", ph: "Ex. : Mme X s’est fait une entorse du poignet en glissant dans le couloir." })}
    <button class="ghost small" id="faitBtn">✨ Proposer à partir des informations saisies</button>
  </div>
  ${S.branches.map((b, bi) => branchCard(b, bi)).join("")}
  <div class="row"><button class="btn" id="addBranch">＋ Ajouter une piste</button></div>
  <div class="card sugg" id="ideas">${ideasBox(ideas)}</div>`;
}
function ideasBox(ideas) {
  ideas = ideas || pisteIdeas(S);
  if (!ideas.length) return `<span class="lbl">Idées de pistes</span><p class="muted small">Renseignez le récit et la situation de travail (ou choisissez un type d’accident à l’étape Récit) pour obtenir des idées de pistes.</p>`;
  return `<span class="lbl">💡 Idées de pistes à explorer <span class="muted">— cliquez pour ouvrir une nouvelle piste</span></span>
  <div class="chips">${ideas.map(c => `<button class="chip sg" data-newpiste="${c.id}"><span class="cat c-${c.cat}">${KB.cats[c.cat]}</span>${esc(c.t)}</button>`).join("")}</div>`;
}
function branchCard(b, bi) {
  return `<div class="card branch ${b.root ? "isroot" : ""}" id="br${bi}">
    <div class="bhead"><strong>Piste ${bi + 1}</strong>${b.root ? `<span class="badge root">Cause racine identifiée</span>` : ""}
      <span class="grow"></span>${S.branches.length > 1 ? `<button class="ghost danger small" data-delbr="${bi}">Supprimer la piste</button>` : ""}</div>
    <ol class="whys">${b.steps.map((s, si) => whyStep(b, bi, s, si)).join("")}</ol>
    <div id="coach${bi}">${coachTips(S, bi).map(t => `<div class="coach">💡 ${t}</div>`).join("")}</div>
    <div class="row">
      <button class="btn small" data-addstep="${bi}">＋ Pourquoi suivant</button>
      <button class="btn small ${b.root ? "on" : ""}" data-root="${bi}">${b.root ? "✓ Cause racine" : "Marquer comme cause racine"}</button>
    </div>
    <div class="sugg" id="sugg${bi}">${suggBox(bi)}</div>
  </div>`;
}
function whyStep(b, bi, s, si) {
  const prev = si === 0 ? S.fait : b.steps[si - 1].a;
  const q = si === 0 ? (prev.trim() ? `Pourquoi « ${esc(short(prev))} » ?` : "Pourquoi l’accident s’est-il produit ?") : `Pourquoi « ${esc(short(prev))} » ?`;
  const isLast = si === b.steps.length - 1;
  return `<li class="why">
    <div class="q"><span class="num">P${si + 1}</span> ${q}</div>
    <textarea ${SPELL} data-f="branches.${bi}.steps.${si}.a" data-live="p5" data-bi="${bi}" rows="2" placeholder="Parce que…">${esc(s.a)}</textarea>
    <div class="row small">
      <select data-f="branches.${bi}.steps.${si}.cat" aria-label="Catégorie"><option value="">Catégorie…</option>${Object.entries(KB.cats).map(([k, v]) => `<option value="${k}" ${s.cat === k ? "selected" : ""}>${v}</option>`).join("")}</select>
      ${b.root && isLast ? `<span class="badge root">Cause racine</span>` : ""}
      <span class="grow"></span>
      ${b.steps.length > 1 ? `<button class="ghost small" data-delstep="${bi}.${si}" title="Supprimer ce pourquoi">✕</button>` : ""}
    </div></li>`;
}
function suggBox(bi) {
  const { k, prev, list } = suggestFor(S, bi);
  const chipC = c => `<button class="chip sg" data-usec="${bi}" data-c="${c.id}"><span class="cat c-${c.cat}">${KB.cats[c.cat]}</span>${esc(c.t)}</button>`;
  const cat = prev && prev.cat ? prev.cat : "";
  const qs = (cat ? KB.questions[cat] : []).concat(k >= 2 ? KB.questions.O : []).concat(!cat && k < 2 ? KB.questions.Ma.slice(0, 1).concat(KB.questions.I.slice(0, 2), KB.questions.Me.slice(0, 1)) : []);
  const uniq = Array.from(new Set(qs)).slice(0, 5);
  return `<span class="lbl">💡 Pistes pour le pourquoi n°${k + 1} <span class="muted">— cliquez pour l’utiliser, puis adaptez le texte</span></span>
  ${list.length ? `<div class="chips">${list.slice(0, 4).map(chipC).join("")}</div>${list.length > 4 ? `<details class="more"><summary>Autres pistes (${list.length - 4})</summary><div class="chips">${list.slice(4).map(chipC).join("")}</div></details>` : ""}` : `<p class="muted small">Pas de suggestion : précisez le récit ou choisissez un type d’accident à l’étape « Récit ».</p>`}
  ${uniq.length ? `<div class="qs"><span class="muted small">Pour vous aider à creuser :</span><ul>${uniq.map(q => `<li>${esc(q)}</li>`).join("")}</ul></div>` : ""}`;
}
function refreshP5(bi) {
  const ideas = $("#ideas"); if (ideas) ideas.innerHTML = ideasBox();
  const list = bi == null ? S.branches.map((_, i) => i) : [bi];
  list.forEach(i => {
    const sg = $("#sugg" + i); if (sg) sg.innerHTML = suggBox(i);
    const co = $("#coach" + i); if (co) co.innerHTML = coachTips(S, i).map(t => `<div class="coach">💡 ${t}</div>`).join("");
    // mettre à jour les intitulés des questions
    const ol = $(`#br${i} .whys`); if (ol) $$(".q", ol).forEach((q, si) => { const b = S.branches[i]; const prev = si === 0 ? S.fait : b.steps[si - 1].a; q.innerHTML = `<span class="num">P${si + 1}</span> ` + (prev.trim() ? `Pourquoi « ${esc(short(prev))} » ?` : (si === 0 ? "Pourquoi l’accident s’est-il produit ?" : "Pourquoi ?")); });
  });
}
/* ---------- Étape 6 ---------- */
function renderMesures() {
  const sc = KB.themes.filter(t => activeThemes(S).includes(t.id)).flatMap(t => t.exist);
  return `
  <div class="card">
    ${field("Mesures de prévention déjà existantes en lien avec cet accident", "exist", { area: true, rows: 4 })}
    ${sc.length ? `<div class="chips small"><span class="muted">Ajouter :</span>${sc.map(s => `<button class="chip" data-addline="exist" data-v="${esc(s)}">＋ ${esc(s)}</button>`).join("")}</div>` : ""}
  </div>
  <h2>Mesures de prévention à prévoir pour éviter un nouvel accident</h2>
  ${weakPlan()}
  <div id="actions">${S.actions.map((a, i) => actionCard(a, i)).join("") || `<p class="muted">Aucune action pour l’instant. Ajoutez-en une ou utilisez les suggestions ci-dessous.</p>`}</div>
  <div class="row"><button class="btn" id="addAction">＋ Ajouter une action</button></div>
  <div class="card sugg">${measureSugg()}</div>
  <p class="muted small">Ces actions sont à ajouter à votre plan d’action sécurité pluriannuel (dernier onglet du DUERP).</p>`;
}
function weakPlan() {
  const acts = S.actions.filter(a => a.action.trim());
  const tips = [];
  if (acts.length && acts.every(a => KB.local.weakActions.test(norm(a.action))))
    tips.push("Votre plan ne contient que des rappels ou de la sensibilisation. Ces mesures s’oublient vite : ajoutez au moins une action qui modifie durablement la situation (matériel, aménagement, organisation, procédure écrite).");
  if (acts.some(a => !a.pilote.trim() || !a.delai.trim())) tips.push("Chaque action doit avoir un pilote et un délai, sinon elle risque de ne jamais être réalisée.");
  return tips.map(t => `<div class="coach">💡 ${t}</div>`).join("");
}
function actionCard(a, i) {
  return `<div class="card action">
    <div class="bhead"><strong>Action ${i + 1}</strong>${a.lvl ? `<span class="badge l${a.lvl}">${KB.levels[a.lvl]}</span>` : ""}<span class="grow"></span><button class="ghost danger small" data-delact="${i}">Supprimer</button></div>
    ${field("Action prévue / proposée", `actions.${i}.action`, { area: true, rows: 2 })}
    <div class="grid3">
      ${field("Pilote", `actions.${i}.pilote`, { ph: "Nom / fonction" })}
      ${field("Moyens identifiés", `actions.${i}.moyens`, { ph: "Budget, matériel, temps…" })}
      ${field("Délai", `actions.${i}.delai`, { ph: "Ex. : 31/03/2027", list: "delais" })}
    </div></div>`;
}
function measureSugg() {
  const l = suggestMeasures(S);
  if (!l.length) return `<span class="lbl">💡 Suggestions de mesures</span><p class="muted small">Réalisez d’abord l’analyse 5P : les mesures proposées s’appuient sur les causes identifiées.</p>`;
  return `<span class="lbl">💡 Suggestions de mesures <span class="muted">— classées selon vos causes racines</span></span>
  <p class="muted small">Privilégiez les mesures qui suppriment le risque ou protègent collectivement, avant l’organisation, la formation et les équipements individuels (principes généraux de prévention, art. L4121-2 du Code du travail).</p>
  <div class="chips">${l.map(({ m, why }) => `<button class="chip sg" data-addm="${esc(m.t)}" data-lvl="${m.lvl}"><span class="badge l${m.lvl}">${KB.levels[m.lvl]}</span>${esc(m.t)}<span class="why">${why}</span></button>`).join("")}</div>`;
}
/* ---------- Étape 7 ---------- */
function renderSign() {
  const h = contentHash(S);
  const card = (label, path, s, removable) => {
    const stale = s.img && s.hash && s.hash !== h;
    return `<div class="card sigc">
    <div class="bhead"><strong>${label}</strong><span class="grow"></span>${removable ? `<button class="ghost danger small" data-delautre="${removable - 1}">Retirer</button>` : ""}</div>
    ${field("Nom / Prénom", path + ".name")}
    <div class="sigbox ${s.img ? "has" : ""}">${s.img ? `<img src="${s.img}" alt="Signature"><span class="muted small">Signé le ${frDateTime(s.at)}</span>${stale ? `<span class="warn small">⚠ Le dossier a été modifié après cette signature</span>` : ""}` : `<span class="muted">Non signé</span>`}</div>
    <div class="row"><button class="btn primary" data-sign="${path}">✍️ ${s.img ? "Signer à nouveau" : "Signer"}</button>${s.img ? `<button class="ghost danger" data-unsign="${path}">Effacer</button>` : ""}</div>
  </div>`;
  };
  return `${field("Date de l’analyse", "dateAn", { type: "date" })}
  <div class="tipbox">Chaque personne signe avec le stylet de la tablette graphique, la souris ou le doigt sur un écran tactile. La signature est datée et reprise dans le Word et le PDF.</div>
  <div class="cards">${ROLES.map(([k, l]) => card(l, "sig." + k, S.sig[k])).join("")}
  ${S.autres.map((s, i) => card("Autre participant", "autres." + i, s, i + 1)).join("")}</div>
  <div class="row"><button class="btn" id="addAutre">＋ Ajouter un participant (« Autres »)</button></div>`;
}
/* ---------- Étape 8 ---------- */
function renderExport() {
  const miss = [];
  if (!S.etab) miss.push(["Nom de l’établissement", 0]); if (!S.victime) miss.push(["Nom de la victime", 0]); if (!S.dateAcc) miss.push(["Date de l’accident", 0]);
  if (!S.recit.trim()) miss.push(["Récit de l’accident", 1]); if (!S.lesions.trim()) miss.push(["Siège et nature des lésions", 1]);
  if (!S.fait.trim() || !S.branches.some(b => b.steps.some(s => s.a.trim()))) miss.push(["Analyse 5P", 4]);
  else if (!S.branches.some(b => b.root)) miss.push(["Aucune cause racine marquée", 4]);
  if (!S.actions.length) miss.push(["Mesures de prévention à prévoir", 5]);
  const h = contentHash(S); const sigs = allSigs(S);
  const signed = sigs.filter(x => x.s.img).length; const stale = sigs.filter(x => x.s.img && x.s.hash && x.s.hash !== h);
  return `
  <div class="card">
    <span class="lbl">Vérification</span>
    ${miss.length ? `<ul class="check">${miss.map(([m, st]) => `<li>⚠ ${m} <button class="linkbtn" data-go="${st}">compléter</button></li>`).join("")}</ul>` : `<p class="ok">✓ Toutes les rubriques principales sont renseignées.</p>`}
    <p>${signed} signature(s) sur ${sigs.length} participant(s).</p>
    ${stale.length ? `<p class="warn">⚠ ${stale.length} signature(s) apposée(s) avant la dernière modification du dossier (${stale.map(x => esc(x.s.name || x.label)).join(", ")}).</p>` : ""}
  </div>
  <div class="row big">
    <button class="primary" id="docxBtn">⬇ Formulaire Word (.docx)</button>
    <button class="primary" id="pdfBtn">⬇ Formulaire PDF</button>
  </div>
  ${Folder.supported ? `<div class="card"><span class="lbl">Dossier de sauvegarde</span>
    ${Folder.handle ? `<p>Les fichiers vont dans le dossier <b>« ${esc(Folder.handle.name)} »</b>. <button class="linkbtn" id="pickFolder">Changer</button></p>
    <button class="btn primary" id="saveAll">💾 Tout enregistrer dans ce dossier (Word + PDF + dossier modifiable)</button>`
    : `<p class="muted">Choisissez un dossier de votre ordinateur (par exemple un dossier OneDrive « Analyses AT ») : le Word, le PDF et le dossier modifiable y seront enregistrés en un clic.</p><button class="btn" id="pickFolder">📁 Choisir le dossier de sauvegarde</button>`}</div>`
  : `<p class="muted small">Les fichiers téléchargés vont dans le dossier « Téléchargements ». Pour choisir le dossier à chaque fois : dans Chrome ou Edge, Paramètres → Téléchargements → activez « Toujours demander où enregistrer les fichiers ».</p>`}
  <h2>Sauvegarder ou transférer le dossier</h2>
  <p class="muted">Le fichier « dossier modifiable » (.json) contient tout le dossier, photos et signatures comprises. Il permet de le rouvrir plus tard ou sur un autre appareil avec « Importer ».</p>
  <div class="row">
    <button class="btn" id="jsonBtn">💾 Sauvegarder le dossier modifiable (.json)</button>
    <label class="btn">📂 Importer un dossier<input type="file" accept=".json,application/json" id="importIn" hidden></label>
    <label class="btn">Importer une fiche ou déclaration (.pdf)<input type="file" accept=".pdf,application/pdf" id="pdfIn" hidden></label>
  </div>`;
}

/* ============ Évènements ============ */
document.addEventListener("input", e => {
  const t = e.target; if (!S || !t.dataset || !t.dataset.f) return;
  setPath(S, t.dataset.f, t.value); touch();
  if (t.tagName === "TEXTAREA") autoGrow(t);
  if (t.dataset.f === "etab") pref.set("etab", t.value);
  const live = t.dataset.live;
  if (live) {
    clearTimeout(document._lt);
    document._lt = setTimeout(() => {
      if (live === "p5") refreshP5(t.dataset.bi != null ? +t.dataset.bi : null);
      if (live === "recit") { const c = $("#recitCoach"); if (c) c.innerHTML = recitCoach(); const tb = $("#themesBox"); if (tb) tb.innerHTML = themesBox(); }
    }, 350);
  }
});
document.addEventListener("change", e => {
  const t = e.target; if (!S || !t.dataset || !t.dataset.f || t.tagName !== "SELECT") return;
  setPath(S, t.dataset.f, t.value); touch(); refreshP5();
});
document.addEventListener("click", async e => {
  const b = e.target.closest("button, [data-open]"); if (!b) return;
  const d = b.dataset;
  if (b.id === "homeBtn") { if (S) { clearTimeout(saveTimer); try { await DB.put(S); } catch (e) { } folderAutoJson(S); } S = null; render(); return; }
  if (b.id === "newBtn") { S = newDossier(); step = 0; await DB.put(S); render(); return; }
  if (d.open) { S = await DB.get(d.open); migrate(S); step = 0; render(); return; }
  if (d.del) { if (await askConfirm("Supprimer définitivement ce dossier de cet appareil ?", "Supprimer")) { await DB.del(d.del); render(); } return; }
  if (b.id === "modalOk" || b.id === "modalCancel") return;
  if (b.id === "pickFolder") { await pickFolder(); render(); return; }
  if (b.id === "backupAll") { await backupAll(); return; }
  if (!S) return;
  if (d.go != null && d.go !== "") { go(+d.go); return; }
  if (b.id === "prevBtn") { go(step - 1); return; }
  if (b.id === "nextBtn") { if (step === STEPS.length - 1) { S = null; render(); } else go(step + 1); return; }
  if (d.set) { const cur = getPath(S, d.set); setPath(S, d.set, cur === d.v ? "" : d.v); touch(); render(); return; }
  if (d.toggle) { const arr = getPath(S, d.toggle); const i = arr.indexOf(d.v); i >= 0 ? arr.splice(i, 1) : arr.push(d.v); touch(); render(); return; }
  if (d.addto) { const cur = getPath(S, d.addto).trim(); setPath(S, d.addto, cur ? (cur + (/[—-]$/.test(cur) ? " " : ", ") + d.v) : d.v); touch(); render(); return; }
  if (d.addline) { const cur = getPath(S, d.addline).trim(); setPath(S, d.addline, (cur ? cur + "\n" : "") + "- " + d.v); touch(); render(); return; }
  if (d.theme) { const act = activeThemes(S).includes(d.theme); S.themes[d.theme] = !act; touch(); $("#themesBox").innerHTML = themesBox(); return; }
  if (b.id === "faitBtn") { if (S.fait.trim() && !(await askConfirm("Remplacer le fait actuel par une proposition ?", "Remplacer"))) return; S.fait = proposeFait(S); touch(); render(); return; }
  if (b.id === "addBranch") { S.branches.push({ steps: [{ a: "", cat: "", sid: "" }], root: false }); touch(); render(); setTimeout(() => { const el = $("#br" + (S.branches.length - 1)); el && el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30); return; }
  if (d.newpiste) { const c = CAUSES[d.newpiste]; const empty = S.branches.find(x => x.steps.length === 1 && !x.steps[0].a.trim()); const br = empty || { steps: [], root: false }; if (empty) br.steps = []; else S.branches.push(br); br.steps.push({ a: c.t, cat: c.cat, sid: c.id }, { a: "", cat: "", sid: "" }); touch(); render(); const i = S.branches.indexOf(br); setTimeout(() => { const el = $("#br" + i); el && el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30); return; }
  if (d.delbr != null && d.delbr !== "") { if (await askConfirm("Supprimer cette piste et ses « pourquoi » ?", "Supprimer")) { S.branches.splice(+d.delbr, 1); touch(); render(); } return; }
  if (d.addstep != null && d.addstep !== "") { const br = S.branches[+d.addstep]; br.steps.push({ a: "", cat: "", sid: "" }); touch(); render(); focusLast(+d.addstep); return; }
  if (d.delstep) { const [bi, si] = d.delstep.split(".").map(Number); S.branches[bi].steps.splice(si, 1); touch(); render(); return; }
  if (d.root != null && d.root !== "") { const br = S.branches[+d.root]; br.root = !br.root; if (br.root) { while (br.steps.length > 1 && !br.steps[br.steps.length - 1].a.trim()) br.steps.pop(); } touch(); render(); return; }
  if (d.usec != null && d.usec !== "") {
    const bi = +d.usec; const c = CAUSES[d.c]; const br = S.branches[bi];
    const last = br.steps[br.steps.length - 1];
    if (last && !last.a.trim()) { last.a = c.t; last.cat = c.cat; last.sid = c.id; } else br.steps.push({ a: c.t, cat: c.cat, sid: c.id });
    touch(); render(); const el = $("#br" + bi); el && el.scrollIntoView({ block: "start" }); return;
  }
  if (b.id === "addAction") { S.actions.push({ action: "", pilote: "", moyens: "", delai: "", lvl: 0 }); touch(); render(); return; }
  if (d.addm) { S.actions.push({ action: d.addm, pilote: "", moyens: "", delai: "", lvl: +d.lvl }); touch(); render(); toast("Action ajoutée : complétez le pilote, les moyens et le délai."); return; }
  if (d.delact != null && d.delact !== "") { S.actions.splice(+d.delact, 1); touch(); render(); return; }
  if (b.id === "addAutre") { S.autres.push({ name: "" }); touch(); render(); return; }
  if (d.delautre != null && d.delautre !== "") { S.autres.splice(+d.delautre, 1); touch(); render(); return; }
  if (d.sign) {
    const s = getPath(S, d.sign);
    const role = (ROLES.find(r => "sig." + r[0] === d.sign) || [0, "Autre participant"])[1];
    openPad({ mode: "sign", title: "Signature — " + role + (s.name ? " : " + s.name : ""), onDone: (img, w, h) => { s.img = img; s.w = w; s.h = h; s.at = Date.now(); s.hash = contentHash(S); touch(); render(); } });
    return;
  }
  if (d.unsign) { const s = getPath(S, d.unsign); delete s.img; delete s.at; delete s.hash; touch(); render(); return; }
  if (b.id === "sketchBtn") { openPad({ mode: "sketch", title: "Croquis de la situation", onDone: (img, w, h) => { S.photos.push({ data: img, w, h, caption: "Croquis" }); touch(); render(); } }); return; }
  if (d.pdel != null && d.pdel !== "") { S.photos.splice(+d.pdel, 1); touch(); render(); return; }
  if (d.pmove != null && d.pmove !== "") { const i = +d.pmove, j = i + (+d.d); const p = S.photos; [p[i], p[j]] = [p[j], p[i]]; touch(); render(); return; }
  if (b.id === "docxBtn") { await exportDocx(false); return; }
  if (b.id === "pdfBtn") { await exportPdf(); return; }
  if (b.id === "saveAll") { await saveAllToFolder(); return; }
  if (b.id === "shareBtn") { await exportDocx(true); return; }
  if (b.id === "jsonBtn") { await downloadBlob(new Blob([JSON.stringify(S)], { type: "application/json" }), fileBase() + ".json"); return; }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (["pdfHome", "pdfCurrent", "pdfIn"].includes(t.id)) {
    const f = t.files && t.files[0];
    t.value = "";
    if (f) await openPdfImport(f);
    return;
  }
  if (t.id === "photoIn") { for (const f of t.files) { try { const r = await loadImage(f); S.photos.push({ data: r.data, w: r.w, h: r.h, caption: "" }); } catch (err) { toast("Image illisible : " + f.name); } } touch(); render(); }
  if (t.id === "importIn" || t.id === "importHome") {
    const f = t.files[0]; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (o && Array.isArray(o.dossiers)) { let n = 0; for (const d of o.dossiers) { if (!d || !d.id || !Array.isArray(d.branches)) continue; const ex = await DB.get(d.id); if (ex && ex.updated >= d.updated) continue; migrate(d); await DB.put(d); n++; } t.value = ""; render(); toast(n + " dossier(s) restauré(s) depuis la sauvegarde."); return; }
      if (!o || !o.id || !Array.isArray(o.branches)) throw new Error("format");
      const ex = await DB.get(o.id);
      if (ex && ex.updated > o.updated && !(await askConfirm("La version présente sur cet appareil est plus récente que le fichier importé. Remplacer quand même ?", "Remplacer"))) return;
      migrate(o); S = o; await DB.put(S); step = 0; render(); toast("Dossier importé.");
    } catch (err) { toast("Fichier non reconnu."); }
  }
});
function focusLast(bi) { setTimeout(() => { const ts = $$(`#br${bi} textarea`); const t = ts[ts.length - 1]; t && t.focus(); }, 30); }
function migrate(d) { const n = newDossier(); for (const k in n) if (d[k] === undefined) d[k] = n[k]; ROLES.forEach(([k]) => { if (!d.sig[k]) d.sig[k] = { name: "" }; }); }

/* ============ Images ============ */
function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { const max = 1600; let w = img.naturalWidth, h = img.naturalHeight; const r = Math.min(1, max / Math.max(w, h)); w = Math.round(w * r); h = Math.round(h * r); const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url); res({ data: c.toDataURL("image/jpeg", 0.8), w, h }); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(); }; img.src = url;
  });
}

/* ============ Pavé de signature / croquis ============ */
const Pad = { cv: null, ctx: null, mode: "sign", drawing: false, pts: [], box: null, onDone: null, color: "#111", empty: true, strokes: [] };
function openPad({ mode, title, onDone }) {
  Pad.mode = mode; Pad.onDone = onDone; Pad.color = mode === "sign" ? "#0b1f4d" : "#111"; Pad.strokes = [];
  $("#padTitle").textContent = title;
  $("#padColors").hidden = mode !== "sketch";
  $("#padHint").textContent = mode === "sign" ? "Signez dans le cadre avec le doigt, un stylet ou la souris" : "Dessinez la situation (lieux, position des personnes, matériel)";
  const ov = $("#pad"); ov.hidden = false; ov.classList.toggle("sketch", mode === "sketch"); document.body.classList.add("noscroll");
  requestAnimationFrame(resizePad);
}
function resizePad() {
  const cv = $("#padCanvas"); const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  Pad.cv = cv; Pad.ctx = cv.getContext("2d"); Pad.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); Pad.dpr = dpr;
  redrawPad();
}
function clearPadSurface() { const c = Pad.ctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, Pad.cv.width, Pad.cv.height); if (Pad.mode === "sketch") { c.fillStyle = "#fff"; c.fillRect(0, 0, Pad.cv.width, Pad.cv.height); } c.restore(); }
function redrawPad() { clearPadSurface(); Pad.strokes.forEach(s => drawStroke(s)); }
function drawStroke(s) {
  const c = Pad.ctx; c.strokeStyle = s.color; c.lineWidth = s.w; c.lineCap = "round"; c.lineJoin = "round";
  const p = s.pts; if (!p.length) return;
  c.beginPath(); c.moveTo(p[0][0], p[0][1]);
  if (p.length === 1) { c.lineTo(p[0][0] + 0.1, p[0][1] + 0.1); }
  for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; c.quadraticCurveTo(p[i][0], p[i][1], mx, my); }
  if (p.length > 1) c.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  c.stroke();
}
function padPos(e) { const r = Pad.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function initPad() {
  const cv = $("#padCanvas");
  cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); Pad.drawing = true; Pad.cur = { color: Pad.color, w: Pad.mode === "sign" ? 2.6 : 3, pts: [padPos(e)] }; Pad.strokes.push(Pad.cur); redrawPad(); });
  cv.addEventListener("pointermove", e => { if (!Pad.drawing) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; evs.forEach(ev => Pad.cur.pts.push(padPos(ev))); redrawPad(); });
  const end = e => { if (!Pad.drawing) return; Pad.drawing = false; };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end); cv.addEventListener("pointerleave", end);
  $("#padClear").onclick = () => { Pad.strokes = []; redrawPad(); };
  $("#padUndo").onclick = () => { Pad.strokes.pop(); redrawPad(); };
  $("#padCancel").onclick = closePad;
  $("#padOk").onclick = () => {
    if (!Pad.strokes.length) { toast(Pad.mode === "sign" ? "Aucune signature tracée." : "Le croquis est vide."); return; }
    const out = exportPad(); const cb = Pad.onDone; closePad(); cb && cb(out.data, out.w, out.h);
  };
  $$("#padColors button").forEach(b => b.onclick = () => { Pad.color = b.dataset.c; $$("#padColors button").forEach(x => x.classList.toggle("on", x === b)); });
  window.addEventListener("resize", () => { if (!$("#pad").hidden) resizePad(); });
}
function closePad() { $("#pad").hidden = true; document.body.classList.remove("noscroll"); }
function exportPad() {
  const dpr = Pad.dpr; const cv = Pad.cv;
  if (Pad.mode === "sketch") {
    const max = 1600; const r = Math.min(1, max / Math.max(cv.width, cv.height)); const c = document.createElement("canvas"); c.width = Math.round(cv.width * r); c.height = Math.round(cv.height * r);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(cv, 0, 0, c.width, c.height);
    return { data: c.toDataURL("image/jpeg", 0.85), w: c.width, h: c.height };
  }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  Pad.strokes.forEach(s => s.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
  const pad = 8; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = x1 + pad; y1 = y1 + pad;
  const w = (x1 - x0) * dpr, h = (y1 - y0) * dpr; const sc = Math.min(1, 900 / w, 300 / h);
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
  c.getContext("2d").drawImage(cv, x0 * dpr, y0 * dpr, w, h, 0, 0, c.width, c.height);
  return { data: c.toDataURL("image/png"), w: c.width, h: c.height };
}

/* ============ Génération du .docx ============ */
const NS = { w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main", r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships", wp: "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing", a: "http://schemas.openxmlformats.org/drawingml/2006/main", pic: "http://schemas.openxmlformats.org/drawingml/2006/picture", rel: "http://schemas.openxmlformats.org/package/2006/relationships", xml: "http://www.w3.org/XML/1998/namespace" };
const EMU_CM = 360000;
function fileBase() { const n = (S.victime || "victime").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, ""); return `HSE_FO_010_Analyse_AT_${n}_${S.dateAcc || todayISO()}`; }
async function downloadBlob(blob, name) {
  const dl = await capUse("downloads");
  if (dl) {
    try { await dl.save({ filename: name, data: blob }); toast("Fichier enregistré : " + name); }
    catch (e) { if (e && e.code === "declined") return; toast(e && e.code === "host_unavailable" ? "Cette application ne peut pas enregistrer de fichier : ouvrez la page dans un navigateur." : "Enregistrement impossible (" + (e && e.code || "erreur") + ")."); }
    return;
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
async function exportDocx(share) {
  try {
    const blob = await buildDocx(S); const name = fileBase() + ".docx";
    if (share) { const file = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } }
    await downloadBlob(blob, name);
  } catch (err) { if (err && err.name === "AbortError") return; console.error(err); toast("Erreur lors de la génération du document."); }
}
async function buildDocx(D) {
  const zip = await JSZip.loadAsync(TEMPLATE_B64, { base64: true });
  const parse = t => new DOMParser().parseFromString(t.replace(/^﻿/, ""), "application/xml");
  const doc = parse(await zip.file("word/document.xml").async("string"));
  const rels = parse(await zip.file("word/_rels/document.xml.rels").async("string"));
  let imgN = 0, prId = 5000;
  const up = (n, ln) => { while (n && n.localName !== ln) n = n.parentNode; return n; };
  const tNodes = (scope, tok) => Array.from(scope.getElementsByTagNameNS(NS.w, "t")).filter(t => t.textContent.includes(tok));
  const mk = (ln) => doc.createElementNS(NS.w, "w:" + ln);
  const mkT = (txt) => { const t = mk("t"); t.setAttributeNS(NS.xml, "xml:space", "preserve"); t.textContent = txt; return t; };
  function setTok(scope, tok, val) {
    val = String(val ?? "");
    tNodes(scope, tok).forEach(t => {
      const full = t.textContent; const i = full.indexOf(tok); const before = full.slice(0, i), after = full.slice(i + tok.length);
      const lines = (before + val + after).split("\n");
      t.textContent = lines[0]; t.setAttributeNS(NS.xml, "xml:space", "preserve");
      let ref = t;
      for (let k = 1; k < lines.length; k++) { const br = mk("br"); ref.parentNode.insertBefore(br, ref.nextSibling); const nt = mkT(lines[k]); br.parentNode.insertBefore(nt, br.nextSibling); ref = nt; }
    });
  }
  function addImage(dataURL) {
    const m = dataURL.match(/^data:image\/(png|jpeg);base64,(.*)$/); if (!m) return null;
    imgN++; const ext = m[1] === "png" ? "png" : "jpeg"; const name = `atimg${imgN}.${ext}`;
    zip.file("word/media/" + name, m[2], { base64: true });
    const rel = rels.createElementNS(NS.rel, "Relationship"); const rid = "rIdAt" + imgN;
    rel.setAttribute("Id", rid); rel.setAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"); rel.setAttribute("Target", "media/" + name);
    rels.documentElement.appendChild(rel); return rid;
  }
  function drawingRun(rid, cx, cy) {
    const id = ++prId;
    const xml = `<w:r xmlns:w="${NS.w}" xmlns:r="${NS.r}" xmlns:wp="${NS.wp}" xmlns:a="${NS.a}" xmlns:pic="${NS.pic}"><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="Image ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="img${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    return doc.importNode(parse(xml).documentElement, true);
  }
  const fit = (w, h, maxW, maxH) => { const r = Math.min(maxW / w, maxH / h); return [Math.round(w * r * EMU_CM), Math.round(h * r * EMU_CM)]; };
  // lignes : tableau de lignes, chaque ligne = chaîne ou tableau de segments {t, b} / {img, cx, cy}
  function fillBlock(name, lines, cpl) {
    const t = tNodes(doc, `{{B:${name}:`)[0]; if (!t) return;
    const n = +t.textContent.match(/:(\d+)\}\}/)[1];
    const p = up(t, "p"); const parent = p.parentNode;
    const est = lines.reduce((a, l) => { const txt = typeof l === "string" ? l : l.map(s => s.t || "").join(""); const hasImg = typeof l !== "string" && l.some(s => s.img); return a + (hasImg ? 8 : Math.max(1, Math.ceil(txt.length / cpl))); }, 0);
    const pad = Math.max(0, n - est);
    const all = lines.concat(Array(pad).fill(""));
    all.forEach(line => {
      const np = p.cloneNode(true); Array.from(np.childNodes).forEach(c => { if (c.localName !== "pPr") np.removeChild(c); });
      const segs = typeof line === "string" ? [{ t: line }] : line;
      segs.forEach(s => {
        if (s.img) { np.appendChild(drawingRun(s.img, s.cx, s.cy)); return; }
        const r = mk("r"); if (s.b) { const rp = mk("rPr"); rp.appendChild(mk("b")); r.appendChild(rp); } r.appendChild(mkT(s.t || "")); np.appendChild(r);
      });
      parent.insertBefore(np, p);
    });
    parent.removeChild(p);
  }
  const textLines = s => String(s || "").replace(/\r/g, "").split("\n");

  // En-tête
  setTok(doc, "{{T:ETAB}}", D.etab);
  setTok(doc, "{{T:VICTIME}}", D.victime ? " " + D.victime : "");
  setTok(doc, "{{T:DATE_ACC}}", D.dateAcc ? frDate(D.dateAcc) + (D.heureAcc ? " à " + D.heureAcc.replace(":", "h") : "") : "");
  const cb = (tok, on) => tNodes(doc, `{{CB:${tok}}}`).forEach(t => {
    t.textContent = on ? "☒" : "☐";
    const rPr = t.parentNode.getElementsByTagNameNS(NS.w, "rPr")[0]; const f = rPr && rPr.getElementsByTagNameNS(NS.w, "rFonts")[0];
    if (f) ["ascii", "hAnsi", "eastAsia", "cs"].forEach(k => f.setAttributeNS(NS.w, "w:" + k, "MS Gothic"));
  });
  cb("SST_OUI", D.sst === "oui"); cb("SST_NON", D.sst === "non");
  cb("APP15_OUI", D.app15 === "oui"); cb("APP15_NON", D.app15 === "non");
  cb("TR_NON", D.transport === "non"); cb("TR_OUI", D.transport === "oui");
  cb("TR_SAMU", D.transport === "oui" && D.transportMode.includes("samu")); cb("TR_POMP", D.transport === "oui" && D.transportMode.includes("pompiers"));
  ["CDI", "CDD", "TH", "STAG", "EXT"].forEach(k => cb(k, D.contrat.includes(k)));
  setTok(doc, "{{T:ANC}}", D.anciennete);
  setTok(doc, "{{T:LESIONS}}", D.lesions);
  // Blocs texte
  fillBlock("RECIT", textLines(D.recit), 115);
  fillBlock("INDIV", textLines(D.indiv), 70);
  fillBlock("TACHE", textLines(D.tache), 70);
  fillBlock("METH", textLines(D.meth), 70);
  fillBlock("MAT", textLines(D.mat), 70);
  fillBlock("MILIEU", textLines(D.milieu), 70);
  fillBlock("EXIST", textLines(D.exist), 115);
  // Photos
  const ph = [];
  if (D.photos.length) {
    const segs = [];
    D.photos.forEach((p, i) => { const rid = addImage(p.data); if (!rid) return; const [cx, cy] = fit(p.w || 4, p.h || 3, 8.4, 7); if (segs.length) segs.push({ t: "  " }); segs.push({ img: rid, cx, cy }); });
    ph.push(segs);
    const caps = D.photos.map((p, i) => p.caption ? `Image ${i + 1} : ${p.caption}` : "").filter(Boolean);
    if (caps.length) ph.push(caps.join("   ·   "));
  }
  fillBlock("PHOTOS", ph, 115);
  // 5P
  const p5 = [];
  if (D.fait.trim()) p5.push([{ t: "Fait étudié : ", b: true }, { t: D.fait.trim().replace(/\n/g, " ") }]);
  const brs = D.branches.filter(b => b.steps.some(s => s.a.trim()));
  brs.forEach((b, bi) => {
    p5.push("");
    if (brs.length > 1) p5.push([{ t: `Piste ${bi + 1}`, b: true }]);
    const st = b.steps.filter(s => s.a.trim());
    st.forEach((s, si) => p5.push([{ t: `Pourquoi n°${si + 1} ? `, b: true }, { t: "→ " + s.a.trim().replace(/\n/g, " ") + (s.cat ? `  [${KB.cats[s.cat]}]` : "") }]));
    if (b.root && st.length) p5.push([{ t: "Cause racine retenue : ", b: true }, { t: st[st.length - 1].a.trim().replace(/\n/g, " ") }]);
  });
  fillBlock("CINQP", p5, 115);
  // Actions
  const atok = tNodes(doc, "{{T:A_ACT}}")[0];
  if (atok) {
    const tr = up(atok, "tr"); Array.from(tr.childNodes).forEach(c => { if (c.nodeType === 8) tr.removeChild(c); });
    const acts = D.actions.filter(a => (a.action + a.pilote + a.moyens + a.delai).trim());
    const rows = Math.max(4, acts.length);
    for (let i = 0; i < rows; i++) {
      const a = acts[i] || {}; const c = tr.cloneNode(true);
      setTok(c, "{{T:A_ACT}}", a.action || ""); setTok(c, "{{T:A_PIL}}", a.pilote || ""); setTok(c, "{{T:A_MOY}}", a.moyens || ""); setTok(c, "{{T:A_DEL}}", a.delai || "");
      tr.parentNode.insertBefore(c, tr);
    }
    tr.parentNode.removeChild(tr);
  }
  // Signatures
  setTok(doc, "{{T:DATE_AN}}", D.dateAn ? frDate(D.dateAn) : "");
  const fillSig = (scope, key, s) => {
    setTok(scope, `{{T:N_${key}}}`, (s && s.name ? s.name : "") + (s && s.img ? `\nSigné le ${frDateTime(s.at)}` : ""));
    const t = tNodes(scope, `{{S:${key}}}`)[0]; if (!t) return;
    const run = up(t, "r");
    if (s && s.img) { const rid = addImage(s.img); const [cx, cy] = fit(s.w || 300, s.h || 100, 4.6, 1.6); run.parentNode.replaceChild(drawingRun(rid, cx, cy), run); }
    else t.textContent = "";
  };
  ROLES.forEach(([k]) => fillSig(doc, k, D.sig[k]));
  const at = tNodes(doc, "{{S:AUT}}")[0];
  if (at) {
    const tr = up(at, "tr"); const list = D.autres.length ? D.autres : [null];
    list.forEach((s, i) => { const c = tr.cloneNode(true); if (i > 0) { const lab = tNodes(c, "AUTRES")[0]; if (lab) lab.textContent = ""; } fillSig(c, "AUT", s); tr.parentNode.insertBefore(c, tr); });
    tr.parentNode.removeChild(tr);
  }
  const ser = x => { let s = new XMLSerializer().serializeToString(x); if (!s.startsWith("<?xml")) s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + s; return s; };
  zip.file("word/document.xml", ser(doc));
  zip.file("word/_rels/document.xml.rels", ser(rels));
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression: "DEFLATE" });
}

/* ============ Démarrage ============ */
(async function init() {
  initPad();
  await DB.open();
  await folderInit();
  if (!DB.db) toast("Stockage local indisponible : pensez à sauvegarder le dossier (.json).", 5000);
  render();
})();
