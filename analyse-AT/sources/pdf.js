"use strict";
/* ============ Export PDF (même mise en page que le formulaire HSE/FO/010) ============ */
const PDF_C = { red: "#B71234", label: "#F2F2F2", band: "#D9D9D9", green: "#E2EFD9", line: "#000000" };
let PDF_LOGO = null;
async function pdfLogo() {
  if (PDF_LOGO) return PDF_LOGO;
  try { const zip = await JSZip.loadAsync(TEMPLATE_B64, { base64: true }); PDF_LOGO = "data:image/jpeg;base64," + await zip.file("word/media/image2.jpeg").async("base64"); }
  catch (e) { PDF_LOGO = ""; }
  return PDF_LOGO;
}
function pdfBox(on) {
  return { svg: `<svg width="9" height="9" viewBox="0 0 9 9"><rect x="0.5" y="0.5" width="8" height="8" fill="none" stroke="#000" stroke-width="0.8"/>${on ? '<path d="M2 2L7 7M7 2L2 7" stroke="#000" stroke-width="1.3"/>' : ""}</svg>`, width: 9, margin: [0, 1.5, 3, 0] };
}
function pdfChecks(label, items) {
  // items: [[texte, coché]]
  const cols = [];
  if (label) cols.push({ text: label, width: 104 });
  items.forEach(([t, on]) => { cols.push(pdfBox(on)); cols.push({ text: t, width: "auto", margin: [0, 0, 7, 0] }); });
  return { columns: cols, columnGap: 0, fontSize: 8.5, margin: [0, 2, 0, 2] };
}
function pdfText(v, minLines) {
  const t = String(v || "").trim();
  if (!t) return { text: "\n".repeat(Math.max(0, (minLines || 1) - 1)) + " " };
  return { text: t };
}
async function buildPdf(D) {
  const logo = await pdfLogo();
  const cell = (content, opts = {}) => Object.assign({ stack: Array.isArray(content) ? content : [content], margin: [4, 3, 4, 3] }, opts);
  const lab = (t, sub) => cell([{ text: t, bold: true }, sub ? { text: sub, italics: true, fontSize: 7.5 } : ""], { fillColor: PDF_C.label });
  const band = t => ({ text: t, bold: true, alignment: "center", fillColor: PDF_C.band, margin: [4, 3, 4, 3] });
  const tLayout = { hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => PDF_C.line, vLineColor: () => PDF_C.line };
  const date = D.dateAcc ? frDate(D.dateAcc) + (D.heureAcc ? " à " + D.heureAcc.replace(":", "h") : "") : "";
  const tm = D.transportMode || [];

  // 5P
  const p5 = [];
  if (D.fait.trim()) p5.push({ text: [{ text: "Fait étudié : ", bold: true }, D.fait.trim()], margin: [0, 2, 0, 4] });
  const brs = D.branches.filter(b => b.steps.some(s => s.a.trim()));
  brs.forEach((b, bi) => {
    const st = b.steps.filter(s => s.a.trim());
    if (brs.length > 1) p5.push({ text: `Piste ${bi + 1}`, bold: true, margin: [0, 4, 0, 1] });
    st.forEach((s, si) => p5.push({ text: [{ text: `Pourquoi n°${si + 1} ?  `, bold: true }, s.a.trim() + (s.cat ? `  [${KB.cats[s.cat]}]` : "")], margin: [8, 1, 0, 1] }));
    if (b.root && st.length) p5.push({ text: [{ text: "Cause racine retenue : ", bold: true, color: PDF_C.red }, st[st.length - 1].a.trim()], margin: [8, 2, 0, 3] });
  });
  if (!p5.length) p5.push({ text: "\n\n\n\n " });

  // Photos
  const photos = [];
  for (let i = 0; i < D.photos.length; i += 2) {
    photos.push({ columns: [0, 1].map(k => { const p = D.photos[i + k]; return p ? { stack: [{ image: p.data, fit: [245, 190] }, p.caption ? { text: `Image ${i + k + 1} : ${p.caption}`, fontSize: 7.5, italics: true, margin: [0, 2, 0, 0] } : ""], width: "*" } : { text: "", width: "*" }; }), columnGap: 10, margin: [0, 4, 0, 4] });
  }

  // Actions
  const acts = D.actions.filter(a => (a.action + a.pilote + a.moyens + a.delai).trim());
  const actRows = [[
    { text: "ACTION PREVUE/PROPOSEE", bold: true, margin: [4, 3, 4, 3] }, { text: "PILOTE", bold: true, margin: [4, 3, 4, 3] },
    { text: "MOYENS IDENTIFIES", bold: true, margin: [4, 3, 4, 3] }, { text: "DELAI", bold: true, margin: [4, 3, 4, 3] }]];
  for (let i = 0; i < Math.max(4, acts.length); i++) { const a = acts[i] || {}; actRows.push([a.action || " \n ", a.pilote || "", a.moyens || "", a.delai || ""].map(t => ({ text: t, margin: [4, 3, 4, 3] }))); }

  // Signatures
  const sigRow = (label, s) => {
    const name = (s && s.name) || "";
    const img = s && s.img ? { image: s.img, fit: [150, 46], alignment: "center", margin: [0, 2, 0, 2] } : { text: " \n \n ", margin: [4, 3, 4, 3] };
    return [{ text: label, bold: true, margin: [4, 6, 4, 6] }, { stack: [name || " ", s && s.img ? { text: "Signé le " + frDateTime(s.at), fontSize: 7, color: "#555" } : ""], margin: [4, 6, 4, 6] }, img];
  };
  const sigBody = [[
    { stack: [{ text: "PERSONNES PRESENTES A L’ANALYSE DE L’ACCIDENT", bold: true }, { text: [{ text: "DATE DE L’ANALYSE", decoration: "underline", background: PDF_C.green }, " : " + (D.dateAn ? frDate(D.dateAn) : "")], margin: [0, 6, 0, 0] }], colSpan: 2, margin: [4, 3, 4, 3] }, {},
    { text: "SIGNATURES", alignment: "center", margin: [4, 3, 4, 3] }]];
  ROLES.forEach(([k, l]) => sigBody.push(sigRow(l.toUpperCase(), D.sig[k])));
  (D.autres.length ? D.autres : [null]).forEach((s, i) => sigBody.push(sigRow(i === 0 ? "AUTRES" : "", s)));

  const dd = {
    pageSize: "A4", pageMargins: [34, 96, 34, 34],
    defaultStyle: { font: "Roboto", fontSize: 9, lineHeight: 1.15 },
    info: { title: "Analyse d’un accident du travail" + (D.victime ? " – " + D.victime : ""), subject: "HSE/FO/010/V02" },
    header: (cur, total) => ({
      margin: [34, 22, 34, 0],
      table: {
        widths: [118, "*", 120], body: [[
          logo ? { image: logo, fit: [108, 44], margin: [4, 4, 4, 4] } : { text: "" },
          { stack: [{ text: "Etablissements et services de l’Adapei-Aria de Vendée", fontSize: 8 }, { text: "Formulaire", bold: true, fontSize: 9, margin: [0, 1] }, { text: "ANALYSE D’UN ACCIDENT DE TRAVAIL", bold: true, fontSize: 13, color: PDF_C.red }], alignment: "center", margin: [2, 6, 2, 2] },
          { stack: [{ text: [{ text: "Réf : " }, { text: "HSE/FO/010/V02", bold: true }] }, "Date de création : 15/04/25", "MAJ 20/05/2026", { text: [{ text: "Page " }, { text: String(cur), bold: true }, { text: " sur " }, { text: String(total), bold: true }] }], fontSize: 7, margin: [4, 5, 2, 2] }
        ]]
      }, layout: tLayout
    }),
    content: [
      {
        table: {
          widths: [300, "*"], body: [
            [{ text: [{ text: "NOM DE L’ETABLISSEMENT", bold: true, italics: true, background: PDF_C.label }, { text: " :   " + (D.etab || ""), italics: true }], colSpan: 2, margin: [4, 4, 4, 4] }, {}],
            [{ text: [{ text: "Nom/Prénom de la victime :   ", bold: true }, D.victime || ""], margin: [4, 4, 4, 4] }, { text: [{ text: "DATE de l'accident :   ", bold: true, background: PDF_C.label }, date], margin: [4, 4, 4, 4] }],
            [cell([
              pdfChecks("Intervention d’un Salarié SST", [["Oui", D.sst === "oui"], ["Non", D.sst === "non"]]),
              pdfChecks("Appel effectué au 15", [["Oui", D.app15 === "oui"], ["Non", D.app15 === "non"]]),
              pdfChecks("Salarié transporté", [["Non", D.transport === "non"], ["Oui", D.transport === "oui"], ["SAMU", D.transport === "oui" && tm.includes("samu")], ["Pompiers", D.transport === "oui" && tm.includes("pompiers")]])
            ]), cell([
              pdfChecks("", [["CDI", D.contrat.includes("CDI")], ["CDD", D.contrat.includes("CDD")], ["TH", D.contrat.includes("TH")]]),
              { text: "Ancienneté : " + (D.anciennete || ""), fontSize: 8.5, margin: [0, 2, 0, 2] },
              pdfChecks("", [["Stagiaire", D.contrat.includes("STAG")], ["Intervenant extérieur", D.contrat.includes("EXT")]])
            ])],
            [cell([{ text: "RECIT DE L'ACCIDENT /QUE S'EST-IL PASSÉ ?", bold: true, margin: [0, 0, 0, 3] }, pdfText(D.recit, 6)]), {}].map((c, i) => i === 0 ? Object.assign(c, { colSpan: 2 }) : c),
            [{ text: [{ text: "Siège et nature des lésions : ", bold: true }, D.lesions || ""], colSpan: 2, margin: [4, 4, 4, 8] }, {}],
          ]
        }, layout: tLayout
      },
      {
        table: {
          widths: [150, "*"], body: [
            [Object.assign(band("DESCRIPTIONS DETAILLÉES DES ÉLÉMENTS PERMETTANT DE COMPRENDRE LA SITUATION DE TRAVAIL"), { colSpan: 2, italics: true, fontSize: 8 }), {}],
            [lab("Description des individus en cause", "(compétence des personnes, formation, capacités, comportement)"), cell(pdfText(D.indiv, 3))],
            [lab("Quelle tâche ou activité réalisée au moment de l'accident"), cell(pdfText(D.tache, 3))],
            [lab("Description de la méthode utilisée", "(Détailler la méthode utilisée pour réaliser la tâche au moment de l'accident)"), cell(pdfText(D.meth, 3))],
            [lab("Description du matériel utilisé", "(outils, produits, matières, équipements …)"), cell(pdfText(D.mat, 3))],
            [lab("Description du milieu", "(locaux, ergonomie du poste, bruit, éclairage, état des sols…)"), cell(pdfText(D.milieu, 3))],
          ]
        }, layout: tLayout, margin: [0, -0.6, 0, 0]
      },
      { text: "Schéma/croquis/photos, de l'accident, de la machine en cause ….", bold: true, margin: [0, 10, 0, 2] },
      photos.length ? { stack: photos } : { text: "Aucune image jointe.", italics: true, color: "#666", margin: [0, 2, 0, 6] },
      {
        table: {
          widths: ["*"], headerRows: 1, keepWithHeaderRows: 1, body: [
            [band("RECHERCHES DES CAUSES DE L'ACCIDENT")],
            [cell([{ text: "Méthode 5P (se poser la question Pourquoi autant de fois que nécessaire, et y répondre à chaque fois)", italics: true, margin: [0, 0, 0, 3] }].concat(p5))]
          ]
        }, layout: tLayout, margin: [0, 8, 0, 0]
      },
      {
        table: { widths: ["*"], headerRows: 1, keepWithHeaderRows: 1, body: [[band("MESURES DE PREVENTION DEJA EXISTANTES EN LIEN AVEC CET ACCIDENT")], [cell(pdfText(D.exist, 4))]] },
        layout: tLayout, margin: [0, 10, 0, 0]
      },
      {
        table: { widths: ["*", 80, 110, 72], headerRows: 2, keepWithHeaderRows: 1, body: [[Object.assign(band("MESURES DE PREVENTION A PREVOIR POUR EVITER UN NOUVEL ACCIDENT"), { colSpan: 4 }), {}, {}, {}]].concat(actRows) },
        layout: tLayout, margin: [0, 10, 0, 0]
      },
      { text: "CES ACTIONS SONT A AJOUTER A VOTRE PLAN D'ACTION SECURITE PLURIANNUELLE (dernier onglet du DUERP)", bold: true, alignment: "center", fontSize: 8, margin: [0, 6, 0, 10] },
      { table: { widths: [130, "*", 160], body: sigBody, dontBreakRows: true }, layout: tLayout, unbreakable: true }
    ]
  };
  return new Promise((res, rej) => { try { pdfMake.createPdf(dd).getBlob(res); } catch (e) { rej(e); } });
}
async function exportPdf() {
  try {
    toast("Préparation du PDF…");
    const blob = await buildPdf(S);
    await downloadBlob(blob, fileBase() + ".pdf");
  } catch (e) { console.error(e); toast("Erreur lors de la génération du PDF."); }
}
