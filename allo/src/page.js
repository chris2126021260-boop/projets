// La page de réglages, en un seul morceau. Pas de police, d'image ni de script venus d'ailleurs.

const STYLE = `
:root{--encre:#17224d;--doux:#5a658f;--papier:#f6f8ff;--trait:#d5dcf3;--soleil:#ffb52e;--appel:#1d7a4f;--fin:#c23a3a;--focus:#3d5bff;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--encre:#e9edff;--doux:#a3aed8;--papier:#121a3a;--trait:#2d3869;--appel:#2c9b67;--fin:#d95555;--focus:#9fb0ff;color-scheme:dark}}
*{box-sizing:border-box;margin:0}
[hidden]{display:none!important}
body{background:var(--papier);color:var(--encre);font:400 1.0625rem/1.5 Roboto,"Segoe UI",system-ui,sans-serif;-webkit-text-size-adjust:100%}
button,input{font:inherit;color:inherit}
button{cursor:pointer;min-height:48px;border:0;border-radius:10px;padding:.6rem 1.1rem;background:none}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.colonne{max-width:34rem;margin:0 auto;padding:0 1.25rem}

.ciel{position:relative;overflow:hidden;background:linear-gradient(var(--haut),var(--bas));color:var(--surciel);transition:color .4s}
.ciel .colonne{position:relative;padding-top:1.1rem;padding-bottom:1.6rem;min-height:19rem;display:flex;flex-direction:column}
.astre{position:absolute;width:7rem;height:7rem;border-radius:50%;background:var(--soleil);left:calc(100% - 7.6rem);top:calc(var(--y)*1%);transition:top .6s ease-out}
.ligne{display:flex;justify-content:space-between;align-items:center}
h1{font-size:1.3rem;font-weight:700}
.heure{position:relative;margin-top:auto;align-self:flex-start;border-radius:10px;font:300 clamp(4.6rem,24vw,8rem)/1.05 "Roboto Condensed","sans-serif-condensed","Arial Narrow",system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.03em}
.heure:focus-within{outline:3px solid currentColor;outline-offset:4px}
.heure input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:1rem;cursor:pointer}
.heure input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
#prochain{max-width:calc(100% - 7.2rem);font-weight:500;line-height:1.35;margin-top:.55rem;font-size:1.1rem;min-height:1.6em}

.jours{display:flex;border-bottom:1px solid var(--trait)}
.jours label{flex:1;text-align:center;position:relative}
.jours input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
.jours span{display:block;padding:.95rem 0 .8rem;border-bottom:4px solid transparent;color:var(--doux)}
.jours input:checked+span{color:var(--encre);font-weight:700;border-color:var(--soleil)}
.jours input:focus-visible+span{outline:3px solid var(--focus);outline-offset:-3px}

.rang{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1.1rem 0;font-weight:500}
.bascule{appearance:none;flex:none;width:56px;height:32px;border-radius:16px;background:var(--trait);position:relative;cursor:pointer;transition:background .2s}
.bascule::after{content:"";position:absolute;width:24px;height:24px;border-radius:50%;left:4px;top:4px;background:#fff;transition:transform .2s}
.bascule:checked{background:var(--appel)}
.bascule:checked::after{transform:translateX(24px)}
.plein{width:100%;background:var(--encre);color:var(--papier);font-weight:600}
.contour{width:100%;border:1.5px solid var(--encre);font-weight:600;margin-top:.75rem}
section{padding-top:2.4rem}
h2{font-size:1.3rem;font-weight:700;line-height:1.25;margin-bottom:.35rem}
.note{color:var(--doux);font-size:.97rem}
ul{list-style:none;padding:0}
li{display:flex;align-items:center;gap:.75rem;border-bottom:1px solid var(--trait);min-height:56px}
li>div{flex:1;padding:.6rem 0;overflow-wrap:anywhere}
li small{display:block;color:var(--doux);font-size:.88rem}
li button{color:var(--doux);padding:.5rem .1rem .5rem .8rem;text-decoration:underline;text-underline-offset:3px}
.champ{display:block;margin-top:1rem;font-weight:500}
input[type=text],input[type=password],input[type=date]{display:block;width:100%;min-height:50px;padding:.6rem .8rem;margin-top:.3rem;border:1.5px solid var(--trait);border-radius:10px;background:none;font-weight:400}
.ajout{display:grid;grid-template-columns:1fr auto;gap:.6rem;margin-top:.9rem;align-items:end}
.ajout>:first-child{grid-column:1/-1}
.ajout input{margin-top:0}
.ajout .plein{width:auto;padding-inline:1.5rem}
#manques li>div{font-family:inherit}
footer{padding:2.5rem 0 3rem}
footer button{text-decoration:underline;text-underline-offset:3px;padding-left:0;color:var(--doux)}
#avis{position:fixed;left:1rem;right:1rem;bottom:1rem;max-width:32rem;margin:auto;padding:.9rem 1.1rem;border-radius:10px;background:var(--encre);color:var(--papier);font-weight:500;z-index:9}

#appel{position:fixed;inset:0;z-index:5;background:linear-gradient(#1b2658,#4a4f9c 62%,#d98a7f);color:#fff;display:flex;flex-direction:column;overflow:hidden}
#appel .colonne{width:100%;flex:1;display:flex;flex-direction:column;min-height:0;padding-top:2.2rem;padding-bottom:1.5rem}
#appel h2{font-size:2.6rem;font-weight:300}
#appel p{color:#e4e7ff}
.sonne{align-self:center;margin:auto;width:9rem;height:9rem;border-radius:50%;background:var(--soleil);animation:sonne 1.4s ease-out infinite}
@keyframes sonne{from{box-shadow:0 0 0 0 #ffb52e99}to{box-shadow:0 0 0 4rem #ffb52e00}}
#dit{flex:1;overflow-y:auto;margin:1.2rem 0;display:flex;flex-direction:column;gap:.9rem}
#dit p{font-size:1.15rem;line-height:1.45;color:#fff;max-width:92%}
#dit .moi{align-self:flex-end;text-align:right;color:#ffd894}
.deux{display:flex;gap:.8rem;margin-top:auto}
.deux button{flex:1;font-weight:600;min-height:60px;color:#fff}
.vert{background:#1d7a4f}.rouge{background:#b93636}
#ecrire{display:grid;grid-template-columns:1fr auto;gap:.6rem;margin-bottom:.8rem}
#ecrire input{margin:0;border-color:#ffffff80;color:#fff}
#ecrire input::placeholder{color:#e4e7ff}
#ecrire button{border:1.5px solid #ffffff80;font-weight:600;color:#fff}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const CORPS = `
<main id="porte" hidden>
  <div class="ciel" style="--haut:#1b2658;--bas:#d98a7f;--surciel:#fff;--y:68"><div class="astre"></div>
    <div class="colonne"><h1>Allô</h1><p style="margin-top:auto;font-size:1.9rem;line-height:1.2;font-weight:300;max-width:calc(100% - 7rem)">L'IA qui t'appelle pour te réveiller</p></div></div>
  <form class="colonne" id="connexion">
    <label class="champ">Mot de passe<input type="password" name="mdp" autocomplete="current-password" required></label>
    <button class="plein" style="margin-top:1rem">Ouvrir</button>
    <p class="note" style="margin-top:1rem">C'est celui que tu as choisi en installant Allô.</p>
  </form>
</main>

<main id="maison" hidden>
  <div class="ciel" id="ciel"><div class="astre"></div>
    <div class="colonne"><div class="ligne"><h1>Allô</h1></div>
      <label class="heure"><span id="chiffres" aria-hidden="true">07:00</span><input type="time" id="heure" aria-label="Heure du réveil" required></label>
      <p id="prochain" role="status"></p></div></div>
  <div class="colonne">
    <fieldset class="jours" id="jours" style="border-width:0 0 1px;padding:0" aria-label="Jours du réveil"></fieldset>
    <label class="rang">Réveil par téléphone<input type="checkbox" role="switch" class="bascule" id="actif"></label>
    <p id="saute" class="note" hidden><span></span> <button id="nesautepas" style="text-decoration:underline;padding:0 .2rem">Ne plus le sauter</button></p>
    <button class="plein" id="essayer">Essayer ici, sans téléphone</button>

    <section><h2>À te rappeler au réveil</h2>
      <p class="note">Allô te lit cette liste, puis répond à tes questions. Sans date, une ligne revient chaque jour.</p>
      <ul id="taches"></ul>
      <form class="ajout" id="ajout"><input type="text" name="texte" maxlength="120" placeholder="Sortir les poubelles" aria-label="Chose à faire" required>
        <input type="date" name="date" aria-label="Date, facultative"><button class="plein">Ajouter</button></form></section>

    <section><h2>Toi</h2>
      <label class="champ">Prénom<input type="text" id="prenom" maxlength="40" autocomplete="given-name"></label>
      <label class="champ">Ville, pour la météo<input type="text" id="ville" maxlength="60" autocomplete="address-level2"></label></section>

    <section><h2>Le téléphone</h2>
      <div id="pasbranche"><p class="note">Pas encore branché. Ajoute ces valeurs dans Cloudflare, sur la page de ton Worker : Settings, puis Variables and Secrets.</p><ul id="manques"></ul></div>
      <div id="branche"><p class="note" id="numeros"></p>
        <button class="contour" id="appeler">M'appeler maintenant</button>
        <button class="contour" id="relier"></button></div></section>

    <section id="blocfile"><h2>Rappels prévus</h2><ul id="file"></ul></section>
    <section id="blocjournal"><h2>Derniers appels</h2><ul id="journal"></ul></section>
    <footer><p class="note" id="cerveau"></p><button id="sortir">Se déconnecter</button></footer>
  </div>
</main>

<div id="appel" role="dialog" aria-modal="true" aria-labelledby="qui" hidden><div class="colonne">
  <h2 id="qui">Allô</h2><p id="statut" role="status">t'appelle</p>
  <div class="sonne" id="sonne"></div><div id="dit" aria-live="polite" hidden></div>
  <form id="ecrire" hidden><input type="text" name="t" placeholder="Ou écris ta réponse" aria-label="Ta réponse" autocomplete="off"><button>Envoyer</button></form>
  <div class="deux"><button class="rouge" id="raccrocher">Refuser</button><button class="vert" id="decrocher">Décrocher</button></div>
</div></div>
<div id="avis" role="alert" hidden></div>
`;

/* Ce code tourne dans le navigateur. */
function navigateur() {
  const $ = (id) => document.getElementById(id);
  const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  let etat, minuterieAvis;

  const avis = (t) => { $("avis").textContent = t; $("avis").hidden = false; clearTimeout(minuterieAvis); minuterieAvis = setTimeout(() => ($("avis").hidden = true), 6000); };
  async function api(route, corps) {
    const r = await fetch("/api/" + route, corps && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) })
      .catch(() => { throw new Error("Pas de connexion. Vérifie ton réseau et réessaie."); });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && route !== "connexion") montrer(false);
    if (!r.ok) throw Object.assign(new Error(d.erreur || "Le serveur a eu un problème. Réessaie."), { statut: r.status });
    return d;
  }
  const agir = async (route, corps, dit) => {
    try { afficher(await api(route, corps)); if (dit) avis(dit); } catch (e) { if (e.statut !== 401) { avis(e.message); if (etat) afficher(etat); } }
  };
  const montrer = (dedans) => { $("porte").hidden = dedans; $("maison").hidden = !dedans; };

  // Le ciel suit l'heure du réveil : nuit, aube, jour, soir.
  const CIELS = [[0, "101737", "26306b"], [5, "1b2658", "5a4f94"], [6.5, "4b5aa8", "f0a08a"], [8, "8fb8ee", "ffe0b8"], [12, "7db4f2", "d6ebff"], [18, "7ea6e6", "ffd3a3"], [20, "47509c", "e88f7c"], [22, "161f4a", "3a3f7d"], [24, "101737", "26306b"]];
  const melange = (a, b, t) => [0, 2, 4].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t));
  function peindre(heure) {
    $("chiffres").textContent = heure;
    const [h, m] = heure.split(":").map(Number), x = h + m / 60;
    const i = CIELS.findIndex((c, k) => x >= c[0] && x < CIELS[k + 1][0]);
    const a = CIELS[i], b = CIELS[i + 1], t = (x - a[0]) / (b[0] - a[0]);
    const haut = melange(a[1], b[1], t), bas = melange(a[2], b[2], t), s = $("ciel").style;
    const clarte = (haut[0] * 0.3 + haut[1] * 0.59 + haut[2] * 0.11 + bas[0] * 0.3 + bas[1] * 0.59 + bas[2] * 0.11) / 2;
    s.setProperty("--haut", `rgb(${haut})`); s.setProperty("--bas", `rgb(${bas})`);
    s.setProperty("--surciel", clarte > 140 ? "#17224d" : "#fff");
    // Une course du soleil simplifiée : lever à 6 h, coucher à 21 h.
    const p = (x - 6) / 15;
    s.setProperty("--y", p < 0 || p > 1 ? 104 : 80 - Math.sin(p * Math.PI) * 74);
  }

  const enJour = (ts, avecHeure = true) => {
    const o = { timeZone: etat.fuseau };
    const cle = (d) => d.toLocaleDateString("en-CA", o);
    const d = new Date(ts), jours = Math.round((Date.parse(cle(d)) - Date.parse(cle(new Date()))) / 864e5);
    const jour = jours === 0 ? "aujourd'hui" : jours === 1 ? "demain" : jours === -1 ? "hier" : d.toLocaleDateString("fr-FR", { ...o, weekday: "long", day: "numeric", month: "long" });
    return jour + (avecHeure ? " à\u00a0" + d.toLocaleTimeString("fr-FR", { ...o, hour: "2-digit", minute: "2-digit" }) : "");
  };
  function ligne(titre, sous, bouton, action) {
    const li = document.createElement("li"), d = document.createElement("div");
    d.textContent = titre; li.append(d);
    if (sous) { const s = document.createElement("small"); s.textContent = sous; d.append(s); }
    if (bouton) { const b = document.createElement("button"); b.textContent = bouton; b.setAttribute("aria-label", bouton + " : " + titre); b.onclick = action; li.append(b); }
    return li;
  }
  const remplir = (el, v) => { if (document.activeElement !== el) el.value = v; };

  function afficher(e) {
    etat = e; montrer(true);
    remplir($("heure"), e.heure); peindre(e.heure);
    remplir($("prenom"), e.prenom); remplir($("ville"), e.ville);
    $("actif").checked = e.actif;
    for (const c of $("jours").querySelectorAll("input")) c.checked = e.jours.includes(Number(c.value));
    $("prochain").textContent = e.prochain ? (e.manques.length ? "Prévu " + enJour(e.prochain) + ", mais le téléphone n'est pas branché" : "Allô t'appelle " + enJour(e.prochain)) : e.actif ? "Choisis au moins un jour" : "Réveil désactivé";
    $("saute").hidden = !e.sauter;
    if (e.sauter) $("saute").firstElementChild.textContent = "Réveil sauté : " + enJour(e.sauter + "T12:00:00Z", false) + ".";
    $("taches").replaceChildren(...e.taches.map((t) => ligne(t.texte, t.date ? enJour(t.date + "T12:00:00Z", false) : "chaque jour", "Rayer", () => agir("taches/rayer", { id: t.id }))));
    $("pasbranche").hidden = !e.manques.length; $("branche").hidden = !!e.manques.length;
    $("manques").replaceChildren(...e.manques.map((m) => { const i = m.indexOf(" ("); return ligne(m.slice(0, i), m.slice(i + 2, -1)); }));
    $("numeros").textContent = "Allô a le " + e.numeroIA + " et n'appelle que toi, au " + e.monNumero + ".";
    $("relier").textContent = e.relie ? "Relier à nouveau le numéro" : "Pouvoir appeler Allô moi-même";
    $("blocfile").hidden = !e.file.length;
    $("file").replaceChildren(...e.file.map((f) => ligne("Allô te rappelle " + enJour(f.ts), "", "Annuler", () => agir("rappel/annuler", { id: f.id }))));
    $("blocjournal").hidden = !e.journal.length;
    $("journal").replaceChildren(...e.journal.slice(0, 10).map((j) => ligne(j.texte, enJour(j.ts))));
    $("cerveau").textContent = "Allô réfléchit avec " + e.cerveau + ".";
  }

  for (const j of [1, 2, 3, 4, 5, 6, 0]) {
    const l = document.createElement("label"), i = document.createElement("input"), s = document.createElement("span");
    i.type = "checkbox"; i.value = j; i.setAttribute("aria-label", JOURS[j]); s.textContent = JOURS[j].slice(0, 3); s.setAttribute("aria-hidden", "true");
    i.onchange = () => agir("reglages", { jours: [...$("jours").querySelectorAll("input:checked")].map((c) => Number(c.value)) });
    l.append(i, s); $("jours").append(l);
  }
  $("heure").oninput = () => $("heure").value && peindre($("heure").value);
  $("heure").onchange = () => $("heure").value && agir("reglages", { heure: $("heure").value });
  $("actif").onchange = () => agir("reglages", { actif: $("actif").checked });
  $("nesautepas").onclick = () => agir("sauter/annuler", {});
  $("prenom").onchange = () => agir("reglages", { prenom: $("prenom").value }, "Prénom enregistré");
  $("ville").onchange = () => agir("reglages", { ville: $("ville").value }, "Ville enregistrée");
  $("ajout").onsubmit = (ev) => { ev.preventDefault(); const f = ev.target; agir("taches", { texte: f.texte.value, date: f.date.value }).then(() => f.reset()); };
  $("appeler").onclick = () => confirm("Allô va faire sonner ton téléphone. L'appel est facturé par Twilio.") && agir("appeler", {}, "Ton téléphone va sonner");
  $("relier").onclick = () => agir("relier", {}, "C'est relié : appelle le " + etat.numeroIA);
  $("sortir").onclick = async () => { await api("deconnexion", {}).catch(() => {}); montrer(false); };
  $("connexion").onsubmit = async (ev) => {
    ev.preventDefault();
    try { await api("connexion", { motDePasse: ev.target.mdp.value }); ev.target.reset(); afficher(await api("etat")); } catch (e) { avis(e.message); }
  };

  // ---------- L'essai dans le navigateur ----------
  const Oreille = window.SpeechRecognition || window.webkitSpeechRecognition;
  let ligneTel, oreille, parle = false, garde;
  const bulle = (t, moi) => { const p = document.createElement("p"); p.textContent = t; if (moi) p.className = "moi"; $("dit").append(p); $("dit").scrollTop = 1e6; };
  const statut = (t) => ($("statut").textContent = t);

  function envoyer(t) { if (ligneTel?.readyState !== 1) return; bulle(t, true); statut("réfléchit"); ligneTel.send(JSON.stringify({ type: "prompt", voicePrompt: t, lang: "fr-FR", last: true })); }
  function ecouter() {
    if (parle || ligneTel?.readyState !== 1) return;
    if (!Oreille) return statut("Écris ta réponse : ce navigateur ne sait pas écouter. Chrome sait le faire.");
    oreille?.abort();
    const o = (oreille = new Oreille());
    let entendu = false, refus = false;
    o.lang = "fr-FR";
    o.onstart = () => statut("t'écoute");
    o.onresult = (ev) => { entendu = true; envoyer(ev.results[0][0].transcript); };
    o.onerror = (ev) => { if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { refus = true; statut("Le micro est bloqué. Écris ta réponse, ou autorise le micro."); } };
    o.onend = () => { if (o === oreille && !entendu && !refus) setTimeout(ecouter, 300); };
    try { o.start(); } catch { /* déjà en écoute */ }
  }
  function dire(t) {
    bulle(t); statut("parle"); parle = true; oreille?.abort(); clearTimeout(garde);
    const suite = () => { if (!parle) return; parle = false; clearTimeout(garde); ecouter(); };
    garde = setTimeout(suite, 3000 + t.length * 90); // certains téléphones oublient de signaler la fin
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "fr-FR";
    const voix = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-") === "fr-FR");
    if (voix) u.voice = voix;
    u.onend = suite;
    speechSynthesis.speak(u);
  }
  function fin() {
    const l = ligneTel; ligneTel = null; l?.close();
    clearTimeout(garde); parle = false; oreille?.abort(); oreille = null; window.speechSynthesis?.cancel();
    if (!$("appel").hidden) { $("appel").hidden = true; $("essayer").focus(); api("etat").then(afficher).catch(() => {}); }
  }
  $("essayer").onclick = () => {
    $("dit").replaceChildren(); statut("t'appelle"); $("ecrire").hidden = $("dit").hidden = true; $("decrocher").hidden = $("sonne").hidden = false; $("raccrocher").textContent = "Refuser";
    $("appel").hidden = false; $("decrocher").focus(); navigator.vibrate?.([400, 250, 400]);
  };
  $("decrocher").onclick = () => {
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance("")); // réveille la voix pendant l'appui
    $("decrocher").hidden = $("sonne").hidden = true; $("raccrocher").textContent = "Raccrocher"; $("ecrire").hidden = $("dit").hidden = false; statut("se connecte");
    const l = (ligneTel = new WebSocket(location.origin.replace(/^http/, "ws") + "/essai"));
    l.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.type === "text") dire(m.token); else if (m.type === "end") fin(); };
    l.onclose = () => { if (ligneTel === l) { avis("L'appel a été coupé."); fin(); } };
  };
  $("raccrocher").onclick = fin;
  $("appel").onkeydown = (ev) => { if (ev.key === "Escape") fin(); };
  $("ecrire").onsubmit = (ev) => {
    ev.preventDefault(); const t = ev.target.t.value.trim(); if (!t) return;
    ev.target.reset(); parle = false; clearTimeout(garde); window.speechSynthesis?.cancel(); oreille?.abort(); oreille = null; envoyer(t);
  };

  api("etat").then(afficher).catch((e) => { montrer(false); if (e.statut !== 401) avis(e.message); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && etat && !$("maison").hidden && $("appel").hidden) api("etat").then(afficher).catch(() => {}); });
}

const ICONE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#4b5aa8"/><circle cx="32" cy="42" r="15" fill="#ffb52e"/><rect y="42" width="64" height="22" fill="#17224d"/></svg>');

// __name : l'outil de publication de Cloudflare glisse des appels à cette fonction dans le code.
export function page() {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#1b2658"><title>Allô</title><link rel="icon" href="${ICONE}"><style>${STYLE}</style></head><body>${CORPS}<script nonce="${nonce}">var __name=(f)=>f;(${navigateur})()</script></body></html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}
