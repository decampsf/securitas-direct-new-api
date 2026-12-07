"use strict";
/* ============ Version hors ligne : utilitaires communs ============ */
async function capUse(name) {
  try { return (window.claude && typeof window.claude.use === "function") ? await window.claude.use(name) : null; }
  catch (e) { return null; }
}
function openModal({ msg, ok = "Confirmer", cancel = "Annuler", html = "" }) {
  return new Promise(res => {
    const m = document.getElementById("modal");
    m.querySelector(".mmsg").textContent = msg;
    m.querySelector(".mextra").innerHTML = html;
    const bOk = m.querySelector("#modalOk"), bNo = m.querySelector("#modalCancel");
    bOk.textContent = ok; bNo.textContent = cancel || ""; bNo.hidden = !cancel;
    m.hidden = false; bOk.focus();
    const done = v => { m.hidden = true; bOk.onclick = bNo.onclick = null; res(v); };
    bOk.onclick = () => done(true); bNo.onclick = () => done(false);
  });
}
function askConfirm(msg, ok) { return openModal({ msg, ok: ok || "Confirmer" }); }
/* Logo Adapei-Aria repris du formulaire officiel */
(async function brandLogo() {
  try { const url = await pdfLogo(); const img = document.getElementById("brandLogo"); if (url && img) { img.src = url; img.hidden = false; } } catch (e) { }
})();
