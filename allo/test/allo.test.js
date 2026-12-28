import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { BASE, Memoire, SECRETS, brancher, signer } from "./simulateur.js";
import { Standard } from "../src/standard.js";
import { instantDe, local, prochainReveil, direHeure } from "../src/temps.js";
import { rappelDirect, reponse, verifier } from "../src/actions.js";
import { consignes, lire, reflechir } from "../src/cerveau.js";
import { accueil } from "../src/conversation.js";
import application from "../src/index.js";

const P = "Europe/Paris";
const souffler = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); for (let i = 0; i < 60; i++) await Promise.resolve(); };

let std, appels, ia, cookie;
async function installer(env = {}, options) {
  appels = brancher(options);
  ia = { file: [], vus: [], run: async (m, o) => { ia.vus.push({ m, o }); const r = ia.file.shift(); if (r instanceof Error) throw r; return { response: r ?? "D'accord." }; } };
  std = new Standard({ storage: new Memoire() }, { ...SECRETS, AI: ia, ...env });
  cookie = "";
}
const poster = (route, corps, o = {}) => std.fetch(new Request(`${BASE}/api/${route}`, { method: "POST", headers: { origin: BASE, cookie, ...o }, body: JSON.stringify(corps) }));
const etat = async () => (await std.fetch(new Request(`${BASE}/api/etat`, { headers: { cookie } }))).json();
async function entrer() {
  const r = await poster("connexion", { motDePasse: SECRETS.MOT_DE_PASSE });
  assert.equal(r.status, 200);
  cookie = r.headers.get("set-cookie").split(";")[0];
}
const versTwilio = (chemin, champs, sig) => { const url = BASE + chemin; return std.fetch(new Request(url, { method: "POST", headers: { "x-twilio-signature": sig ?? signer(url, champs) }, body: new URLSearchParams(champs).toString() })); };
const jetonDe = (a) => /relais\/(\w+)/.exec(a.champs.Twiml)[1];
async function decrocher(jeton, sig) {
  const h = { get: (k) => ({ upgrade: "websocket", "x-twilio-signature": sig ?? signer(`${BASE.replace("https", "wss")}/relais/${jeton}`) })[k] ?? null };
  const r = await std.fetch({ url: `${BASE}/relais/${jeton}`, method: "GET", headers: h });
  if (r.status !== 101) return r;
  const tel = r.webSocket;
  await souffler();
  return { tel, dits: () => tel.recus.filter((m) => m.type === "text").map((m) => m.token), dernier: () => tel.recus.filter((m) => m.type === "text").at(-1)?.token,
    parler: async (t) => { tel.send(JSON.stringify({ type: "prompt", voicePrompt: t, last: true })); await souffler(); } };
}
/** Avance l'horloge jusqu'à l'alarme et la fait sonner. */
async function sonner() { mock.timers.setTime(std.memoire.alarme); std.memoire.alarme = null; await std.alarm(); await souffler(); }

beforeEach(async () => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-12-28T05:00:00Z") }); // lundi, 6 h à Paris
  await installer();
});

test("les heures suivent Paris, y compris aux changements d'heure", () => {
  assert.equal(new Date(instantDe("2026-12-28", "07:00", P)).toISOString(), "2026-12-28T06:00:00.000Z");
  assert.equal(new Date(instantDe("2027-07-01", "07:00", P)).toISOString(), "2027-07-01T05:00:00.000Z");
  const r = { actif: true, heure: "07:00", jours: [0, 1, 2, 3, 4, 5, 6] };
  const suivants = []; let t = Date.parse("2027-03-26T12:00:00Z");
  for (let i = 0; i < 4; i++) { t = prochainReveil(r, null, t, P); suivants.push(local(t, P).heure); }
  assert.deepEqual(suivants, ["07:00", "07:00", "07:00", "07:00"]);
  assert.ok(Number.isFinite(instantDe("2027-03-28", "02:30", P))); // heure qui n'existe pas
  assert.equal(prochainReveil({ ...r, jours: [] }, null, t, P), null);
  assert.equal(local(prochainReveil({ actif: true, heure: "07:00", jours: [1] }, "2026-12-28", Date.parse("2026-12-28T05:00:00Z"), P), P).date, "2027-01-04");
  assert.equal(direHeure("06:45"), "6 heures 45"); assert.equal(direHeure("01:00"), "1 heure");
});

test("seul un vrai oui vaut accord", () => {
  for (const t of ["Oui.", "Ouais, vas-y", "D'accord !", "ok", "C'est ça", "Euh oui"]) assert.equal(reponse(t), "oui", t);
  for (const t of ["Non", "Non merci", "Annule", "Surtout pas"]) assert.equal(reponse(t), "non", t);
  for (const t of ["Oui mais plutôt à 8 heures", "Ok non en fait", "Il fait beau ?", "", "Oui enfin attends", "Pas maintenant"]) assert.equal(reponse(t), null, t);
});

test("les propositions farfelues de l'IA sont refusées", () => {
  const taches = [{ id: "a", texte: "Pain" }];
  assert.equal(verifier({ action: "payer", montant: 10 }, taches), null);
  assert.equal(verifier({ action: "rappel", minutes: 9999 }, taches), null);
  assert.equal(verifier({ action: "changer_heure", heure: "25:00" }, taches), null);
  assert.equal(verifier({ action: "cocher_tache", numero: 4 }, taches), null);
  assert.deepEqual(verifier({ action: "changer_heure", heure: "6:45" }, taches), { action: "changer_heure", heure: "06:45" });
  assert.deepEqual(rappelDirect("Rappelle-moi dans dix minutes"), { action: "rappel", minutes: 10 });
  assert.deepEqual(rappelDirect("Laisse-moi encore 5 minutes"), { action: "rappel", minutes: 5 });
  assert.deepEqual(rappelDirect("rappelle moi dans un quart d'heure"), { action: "rappel", minutes: 15 });
  assert.equal(rappelDirect("Rappelle-moi ce que j'ai à faire"), null);
});

test("la réponse de l'IA est nettoyée avant d'être lue", () => {
  assert.equal(lire("**Bonjour** 😀 !\n- Un").texte, "Bonjour ! Un");
  assert.deepEqual(lire('Bien sûr {"action":"rappel","minutes":5}').action, { action: "rappel", minutes: 5 });
  assert.equal(lire("<think>hum</think>Salut").texte, "Salut");
  assert.ok(lire("Une phrase. ".repeat(100)).texte.length <= 501);
});

test("un modèle retiré est remplacé, et Claude est utilisé avec une clé", async () => {
  ia.file = [new Error("410"), "Salut !"];
  const c = { prenom: "Sam", maintenant: { date: "2026-12-28", heure: "07:00" }, reveil: "x", meteo: "", taches: [] };
  assert.equal((await reflechir(std.env, c, [])).texte, "Salut !");
  assert.equal(ia.vus.length, 2);
  let vu;
  globalThis.fetch = async (u, o) => { vu = { u, corps: JSON.parse(o.body) }; return Response.json({ content: [{ type: "text", text: "Coucou" }] }); };
  assert.equal((await reflechir({ ANTHROPIC_API_KEY: "k" }, c, [{ role: "user", content: "a" }])).texte, "Coucou");
  assert.equal(vu.u, "https://api.anthropic.com/v1/messages");
  assert.match(consignes(c), /Sam/);
});

test("la page est fermée sans mot de passe", async () => {
  assert.equal((await poster("reglages", { heure: "05:00" })).status, 401);
  assert.equal((await std.fetch(new Request(`${BASE}/api/etat`))).status, 401);
  assert.equal((await poster("connexion", { motDePasse: "faux" })).status, 401);
  await entrer();
  assert.equal((await poster("reglages", { heure: "05:00" }, { origin: "https://pirate.test" })).status, 403);
  const vrai = cookie; cookie = "allo=99999999999999.faux";
  assert.equal((await poster("reglages", {})).status, 401);
  cookie = vrai;
  assert.equal((await poster("reglages", { heure: "06:30" })).status, 200);
  assert.doesNotMatch(JSON.stringify(await etat()), new RegExp(`${SECRETS.TWILIO_AUTH_TOKEN}|${SECRETS.MOT_DE_PASSE}|600000001`));
  cookie = "";
  for (let i = 0; i < 8; i++) await poster("connexion", { motDePasse: "faux" });
  assert.equal((await poster("connexion", { motDePasse: SECRETS.MOT_DE_PASSE })).status, 429);
  await installer({ MOT_DE_PASSE: "court" });
  assert.equal((await poster("connexion", { motDePasse: "court" })).status, 503);
});

test("un matin complet : sonnerie, bonjour, rappel accepté, puis second appel", async () => {
  await entrer();
  await poster("reglages", { prenom: "Sam", ville: "Lille", heure: "07:00", jours: [1, 2, 3, 4, 5], actif: true });
  await poster("taches", { texte: "Sortir les poubelles" });
  await poster("taches", { texte: "Plus tard", date: "2027-02-01" });
  assert.equal(std.memoire.alarme, Date.parse("2026-12-28T06:00:00Z"));
  await sonner();
  assert.equal(appels.length, 1);
  assert.equal(appels[0].champs.To, SECRETS.MON_NUMERO);
  assert.equal(appels[0].champs.TimeLimit, "300");
  const j = jetonDe(appels[0]);
  const a = await decrocher(j);
  const bonjour = a.dernier();
  for (const m of [/Bonjour Sam/, /intelligence artificielle/, /7 heures/, /lundi 28 décembre/, /À Lille, il fait moins 1 degré, pluie/, /70 % de risque/, /Sortir les poubelles/]) assert.match(bonjour, m);
  assert.doesNotMatch(bonjour, /Plus tard/);
  assert.equal((await decrocher(j)).status, 403); // le jeton ne sert qu'une fois

  await a.parler("Rappelle-moi dans dix minutes");
  assert.match(a.dernier(), /dans 10 minutes, c'est bien ça/);
  assert.equal((await etat()).file.length, 0); // rien tant qu'il n'a pas dit oui
  await a.parler("Oui");
  assert.match(a.dernier(), /je te rappelle dans 10 minutes/);
  assert.equal((await etat()).file.length, 1);
  await versTwilio(`/twilio/etat/${j}`, { CallStatus: "completed" });

  while (appels.length < 2) await sonner();
  assert.equal(Date.now(), Date.parse("2026-12-28T06:10:00Z"));
  assert.match((await decrocher(jetonDe(appels[1]))).dernier(), /Re-bonjour Sam/);
  assert.equal((await etat()).prochain, Date.parse("2026-12-29T06:00:00Z"));
});

test("l'IA propose, la personne dispose", async () => {
  await entrer();
  await poster("reglages", { heure: "07:00", jours: [1, 2], actif: true });
  await sonner();
  const a = await decrocher(jetonDe(appels[0]));
  ia.file = ['{"action":"changer_heure","heure":"06:15"}'];
  await a.parler("Demain, réveille-moi plus tôt, à 6 h 15");
  assert.match(a.dernier(), /6 heures 15, d'accord/);
  await a.parler("Non");
  assert.equal((await etat()).heure, "07:00");
  ia.file = ['{"action":"changer_heure","heure":"06:15"}', "Il fera froid."];
  await a.parler("Si, 6 h 15 finalement");
  await a.parler("Quel temps fait-il ?"); // ni oui ni non : la proposition tombe
  await a.parler("Oui");
  assert.equal((await etat()).heure, "07:00");
  ia.file = ['{"action":"changer_heure","heure":"06:15"}'];
  await a.parler("Mets 6 h 15");
  await a.parler("Oui");
  assert.equal((await etat()).heure, "06:15");
  assert.match(a.dernier(), /mardi 29 décembre à 6 heures 15/);
  ia.file = ['{"action":"virement","montant":500}'];
  await a.parler("Fais un virement");
  assert.match(a.dernier(), /je ne peux pas/);
});

test("sans réponse, trois essais puis on arrête", async () => {
  await entrer();
  await poster("reglages", { heure: "07:00", jours: [1], actif: true });
  await sonner();
  for (const statut of ["no-answer", "busy", "no-answer"]) {
    await versTwilio(`/twilio/etat/${jetonDe(appels.at(-1))}`, { CallStatus: statut });
    if ((await etat()).file.length) { const n = appels.length; while (appels.length === n) await sonner(); }
  }
  assert.equal(appels.length, 3);
  assert.equal((await etat()).file.length, 0);
});

test("un répondeur ne compte pas comme un réveil", async () => {
  await entrer();
  await poster("reglages", { heure: "07:00", jours: [1], actif: true });
  await sonner();
  const j = jetonDe(appels[0]), a = await decrocher(j);
  await a.parler("Vous êtes bien sur la messagerie de Sam, laissez un message après le bip");
  assert.equal(a.tel.recus.at(-1).type, "end");
  await versTwilio(`/twilio/etat/${j}`, { CallStatus: "completed" });
  assert.equal((await etat()).file.length, 1);
});

test("si Twilio ne dit rien, le filet de sécurité relance quand même", async () => {
  await entrer();
  await poster("reglages", { heure: "07:00", jours: [1], actif: true });
  await sonner();
  while (appels.length < 2) await sonner();
  assert.equal(appels.length, 2);
});

test("silence : une relance, puis on raccroche", async () => {
  await entrer(); await poster("appeler", {});
  const a = await decrocher(jetonDe(appels[0]));
  mock.timers.tick(60000); await souffler();
  assert.match(a.dernier(), /toujours là/);
  mock.timers.tick(30000); await souffler();
  assert.match(a.dernier(), /je raccroche/);
  mock.timers.tick(20000); await souffler();
  assert.equal(a.tel.recus.at(-1).type, "end");
});

test("Twilio en panne : nouvel essai, jamais plus de trois", async () => {
  await installer({}, { twilio: () => [500, {}] });
  await entrer();
  await poster("reglages", { heure: "07:00", jours: [1], actif: true });
  for (let i = 0; i < 6 && std.memoire.alarme < Date.parse("2026-12-28T07:00:00Z"); i++) await sonner();
  assert.equal(appels.length, 3);
  assert.match((await etat()).journal[0].texte, /Appel impossible/);
});

test("appels entrants : signés, et seulement depuis mon numéro", async () => {
  await entrer();
  const c = { From: SECRETS.MON_NUMERO };
  assert.equal((await versTwilio("/twilio/entrant", c, "faux")).status, 403);
  assert.match(await (await versTwilio("/twilio/entrant", { From: "+33611111111" })).text(), /Reject/);
  const x = await (await versTwilio("/twilio/entrant", c)).text();
  assert.match(x, /language="fr-FR"/);
  const j = /relais\/(\w+)/.exec(x)[1];
  assert.equal((await decrocher(j, "faux")).status, 403);
  assert.match((await decrocher(j)).dernier(), /Je t'écoute/);
});

test("budget : dix appels par jour au maximum", async () => {
  await entrer();
  for (let i = 0; i < 12; i++) await poster("appeler", {});
  assert.equal(appels.length, 10);
});

test("sans Twilio, la page le dit et n'appelle pas", async () => {
  await installer({ TWILIO_ACCOUNT_SID: "plus-tard", TWILIO_AUTH_TOKEN: "plus-tard", TWILIO_NUMERO: "plus-tard" });
  await entrer();
  assert.equal((await etat()).manques.length, 3);
  assert.equal((await poster("appeler", {})).status, 400);
  await poster("reglages", { heure: "07:00", jours: [1], actif: true });
  await sonner();
  assert.equal(appels.length, 0);
});

test("ville introuvable et IA en panne ne cassent rien", async () => {
  await entrer();
  assert.equal((await poster("reglages", { ville: "Nullepart" })).status, 400);
  await poster("appeler", {});
  const a = await decrocher(jetonDe(appels[0]));
  ia.file = [new Error("x"), new Error("x"), new Error("x")];
  await a.parler("Raconte-moi quelque chose");
  assert.match(a.dernier(), /répéter/);
});

test("l'accueil reste correct sans prénom, sans météo et avec une longue liste", () => {
  const m = { date: "2027-01-01", heure: "07:05" };
  assert.match(accueil("reveil", { prenom: "", maintenant: m, meteo: "", taches: [] }), /^Bonjour ! .*vendredi premier janvier\. Tu n'as rien/);
  assert.match(accueil("reveil", { prenom: "", maintenant: m, meteo: "", taches: Array.from({ length: 7 }, (_, i) => ({ texte: `t${i}` })) }), /et encore 2 autres/);
});

test("la page se charge et n'accepte aucun script extérieur", async () => {
  const r = await application.fetch(new Request(`${BASE}/`), {});
  assert.match(r.headers.get("content-security-policy"), /default-src 'none'/);
  assert.match(await r.text(), /<title>Allô<\/title>/);
  assert.equal((await application.fetch(new Request(`${BASE}/autre`), {})).status, 404);
});
