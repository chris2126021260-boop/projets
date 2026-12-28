// Tout ce qui touche au vrai téléphone.
// L'idée (une IA qui t'appelle, signatures vérifiées, jeton à usage unique) vient de
// CallMe, de ZeframLou, licence MIT : https://github.com/ZeframLou/call-me

const E164 = /^\+[1-9]\d{7,14}$/;
const xml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

export const DUREE_MAX = 300; // secondes : aucun appel ne peut durer plus longtemps

/** Ce qui manque pour pouvoir téléphoner, en clair. */
export function manques(env) {
  const l = [];
  if (!/^AC[0-9a-fA-F]{32}$/.test(env.TWILIO_ACCOUNT_SID ?? "")) l.push("TWILIO_ACCOUNT_SID (commence par AC, 34 caractères)");
  if (!/^[0-9a-fA-F]{32}$/.test(env.TWILIO_AUTH_TOKEN ?? "")) l.push("TWILIO_AUTH_TOKEN (32 caractères)");
  if (!E164.test(env.TWILIO_NUMERO ?? "")) l.push("TWILIO_NUMERO (le numéro de l'IA, au format +33…)");
  if (!E164.test(env.MON_NUMERO ?? "")) l.push("MON_NUMERO (le tien, au format +33…)");
  return l;
}

const ERREURS = {
  20003: "Twilio refuse les identifiants : vérifie TWILIO_ACCOUNT_SID et TWILIO_AUTH_TOKEN.",
  21210: "TWILIO_NUMERO n'est pas un numéro de ton compte Twilio.",
  21212: "TWILIO_NUMERO n'est pas un numéro de ton compte Twilio.",
  21215: "Les appels vers ton pays sont bloqués : dans Twilio, ouvre Voice, Geo permissions, et coche la France.",
  21219: "Compte d'essai : ton numéro doit d'abord être vérifié dans Twilio.",
};

async function api(env, methode, chemin, champs) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/${chemin}`;
  const r = await fetch(url, {
    method: methode,
    headers: {
      authorization: `Basic ${btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`)}`,
      ...(champs && { "content-type": "application/x-www-form-urlencoded" }),
    },
    body: champs && new URLSearchParams(champs).toString(),
    signal: AbortSignal.timeout(15000),
  });
  const donnees = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(ERREURS[donnees.code] ?? `Twilio a refusé (erreur ${donnees.code ?? r.status}).`);
  return donnees;
}

export function twimlConversation(base, jeton) {
  const url = `${base.replace(/^http/, "ws")}/relais/${jeton}`;
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Connect><ConversationRelay url="${xml(url)}" language="fr-FR"/></Connect></Response>`;
}
export const TWIML_REFUS = '<?xml version="1.0" encoding="UTF-8"?><Response><Reject/></Response>';

export function appeler(env, base, jeton) {
  return api(env, "POST", "Calls.json", {
    To: env.MON_NUMERO, // jamais un autre numéro
    From: env.TWILIO_NUMERO,
    Twiml: twimlConversation(base, jeton),
    StatusCallback: `${base}/twilio/etat/${jeton}`,
    Timeout: "40",
    TimeLimit: String(DUREE_MAX),
  });
}

/** Règle le numéro pour que l'IA décroche quand on l'appelle. */
export async function relierNumero(env, base) {
  const l = await api(env, "GET", `IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(env.TWILIO_NUMERO)}`);
  const numero = l.incoming_phone_numbers?.[0];
  if (!numero) throw new Error("TWILIO_NUMERO n'est pas un numéro de ton compte Twilio.");
  await api(env, "POST", `IncomingPhoneNumbers/${numero.sid}.json`, { VoiceUrl: `${base}/twilio/entrant`, VoiceMethod: "POST" });
}

export function egal(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function hmac(algo, cle, message) {
  const e = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", e.encode(cle), { name: "HMAC", hash: algo }, false, ["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode(message)))));
}

/** Vérifie que la requête vient bien de Twilio : URL + champs triés, HMAC-SHA1. */
export async function signatureValide(env, signature, url, champs = {}) {
  if (!signature || !env.TWILIO_AUTH_TOKEN) return false;
  const donnees = url + Object.keys(champs).sort().map((k) => k + champs[k]).join("");
  return egal(signature, await hmac("SHA-1", env.TWILIO_AUTH_TOKEN, donnees));
}
