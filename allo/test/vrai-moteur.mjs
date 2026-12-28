// Lance Allô dans le vrai moteur de Cloudflare (sans compte) et tient une courte conversation.
import { spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const BASE = "http://localhost:8787", CONFIG = "wrangler.essai.json";
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
delete config.ai; // l'IA de Cloudflare demande un compte
config.vars = { ...config.vars, MOT_DE_PASSE: "un-bon-mot-de-passe", MON_NUMERO: "+33600000001" };
writeFileSync(CONFIG, JSON.stringify(config));
const serveur = spawn("npx", ["wrangler", "dev", "--config", CONFIG, "--port", "8787"], { stdio: ["ignore", "inherit", "inherit"], detached: true });

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let cookie = "";
const api = (route, corps) => fetch(`${BASE}/api/${route}`, { method: corps ? "POST" : "GET", headers: { origin: BASE, cookie }, body: corps && JSON.stringify(corps) });
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await pause(1000); page = await fetch(BASE).then((r) => r.text()).catch(() => null); }
  assert.ok(page, "le serveur ne démarre pas");
  new Function(/<script nonce="[^"]+">([\s\S]*)<\/script>/.exec(page)[1]); // le script de la page est valide

  assert.equal((await api("etat")).status, 401);
  const r = await api("connexion", { motDePasse: "un-bon-mot-de-passe" });
  assert.equal(r.status, 200, await r.clone().text());
  cookie = r.headers.get("set-cookie").split(";")[0];
  const e = await (await api("reglages", { prenom: "Sam", heure: "07:00", jours: [0, 1, 2, 3, 4, 5, 6], actif: true })).json();
  assert.ok(e.prochain > Date.now(), "le réveil n'est pas programmé");

  const tel = new WebSocket(`${BASE.replace("http", "ws")}/essai`, { headers: { cookie, origin: BASE } });
  const recus = [];
  tel.onmessage = (m) => recus.push(JSON.parse(m.data));
  const attendre = async (motif) => {
    for (let i = 0; i < 100; i++) { if (recus.some((m) => motif.test(m.token ?? ""))) return; await pause(100); }
    assert.fail(`pas entendu : ${motif}\n${JSON.stringify(recus)}`);
  };
  const parler = (t) => tel.send(JSON.stringify({ type: "prompt", voicePrompt: t, last: true }));
  await attendre(/Bonjour Sam/);
  parler("Rappelle-moi dans dix minutes"); await attendre(/10 minutes, c'est bien ça/);
  parler("Oui"); await attendre(/téléphone n'est pas encore branché/);
  parler("Au revoir"); await attendre(/bonne journée/);
  tel.close();
  console.log("Tout va bien dans le vrai moteur.");
} finally {
  try { process.kill(-serveur.pid, "SIGTERM"); } catch { /* déjà arrêté */ }
  rmSync(CONFIG, { force: true });
}
process.exit();
