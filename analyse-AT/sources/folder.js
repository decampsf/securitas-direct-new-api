"use strict";
/* ============ Enregistrement : dossier choisi sur l'ordinateur, sauvegarde complète ============ */
const Folder = { handle: null, count: 0, supported: typeof window.showDirectoryPicker === "function" && window.self === window.top };
async function folderInit() {
  if (!Folder.supported) return;
  try { const r = await DB.get("__dir"); if (r && r.handle) Folder.handle = r.handle; } catch (e) { }
}
async function pickFolder() {
  try {
    const h = await window.showDirectoryPicker({ id: "analyses-at", mode: "readwrite" });
    Folder.handle = h; await DB.putRaw({ id: "__dir", handle: h });
    toast("Dossier de sauvegarde : « " + h.name + " »");
  } catch (e) { if (e && e.name !== "AbortError") toast("Ce navigateur ne permet pas de choisir un dossier : les fichiers iront dans Téléchargements."); }
}
async function folderAllowed(ask) {
  const h = Folder.handle; if (!h) return false;
  try {
    if (await h.queryPermission({ mode: "readwrite" }) === "granted") return true;
    return ask ? (await h.requestPermission({ mode: "readwrite" })) === "granted" : false;
  } catch (e) { return false; }
}
async function writeFile(name, blob) {
  const fh = await Folder.handle.getFileHandle(name, { create: true });
  const w = await fh.createWritable(); await w.write(blob); await w.close();
}
async function saveAllToFolder() {
  if (!(await folderAllowed(true))) { toast("Accès au dossier refusé. Choisissez à nouveau le dossier."); return; }
  try {
    toast("Enregistrement en cours…");
    const base = fileBase();
    await writeFile(base + ".docx", await buildDocx(S));
    await writeFile(base + ".pdf", await buildPdf(S));
    await writeFile(base + ".json", new Blob([JSON.stringify(S)], { type: "application/json" }));
    toast("✓ 3 fichiers enregistrés dans « " + Folder.handle.name + " »", 4000);
  } catch (e) { console.error(e); toast("Erreur pendant l’enregistrement dans le dossier."); }
}
async function folderAutoJson(d) {
  // copie de sécurité silencieuse du dossier modifiable, seulement si l'accès est déjà accordé
  if (!Folder.supported || !Folder.handle || !d) return;
  try { if (await folderAllowed(false)) { const keep = S; S = d; const name = fileBase() + ".json"; S = keep; await writeFile(name, new Blob([JSON.stringify(d)], { type: "application/json" })); } } catch (e) { }
}
async function backupAll() {
  const list = (await DB.all()).filter(d => !String(d.id).startsWith("__"));
  if (!list.length) { toast("Aucun dossier à sauvegarder."); return; }
  const blob = new Blob([JSON.stringify({ type: "sauvegarde-analyses-at", date: Date.now(), dossiers: list })], { type: "application/json" });
  const name = "Sauvegarde_analyses_AT_" + todayISO() + ".json";
  if (Folder.handle && await folderAllowed(true)) { try { await writeFile(name, blob); toast("✓ Sauvegarde enregistrée dans « " + Folder.handle.name + " »"); return; } catch (e) { } }
  await downloadBlob(blob, name);
}
function storageBox(n) {
  return `<div class="card storage">
    <span class="lbl">Où sont enregistrés les dossiers ?</span>
    <p class="small">Les dossiers en cours sont gardés <b>dans ce navigateur, sur cet appareil</b>, avec leurs photos et signatures. Ils disparaissent si l’on efface les données du navigateur, et ne sont pas visibles depuis un autre ordinateur.</p>
    <p class="small">Pensez à faire une sauvegarde régulière : elle contient tous les dossiers, signatures comprises, et se restaure avec « Importer ».</p>
    <div class="row">
      <button class="btn" id="backupAll" ${n ? "" : "disabled"}>💾 Sauvegarder tous les dossiers (${n})</button>
      ${Folder.supported ? `<button class="btn" id="pickFolder">📁 ${Folder.handle ? "Dossier : « " + esc(Folder.handle.name) + " » (changer)" : "Choisir un dossier de sauvegarde"}</button>` : ""}
    </div>
  </div>`;
}
