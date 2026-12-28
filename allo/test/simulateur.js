// Remplace Cloudflare, Twilio, la météo et l'IA pour tester sans compte ni dépense.
import { createHmac } from "node:crypto";

export const SECRETS = {
  MOT_DE_PASSE: "un-bon-mot-de-passe", MON_NUMERO: "+33600000001", TWILIO_NUMERO: "+33900000002",
  TWILIO_ACCOUNT_SID: "AC" + "0".repeat(32), TWILIO_AUTH_TOKEN: "f".repeat(32), FUSEAU: "Europe/Paris",
};
export const BASE = "https://allo.exemple.workers.dev";

class Prise extends EventTarget {
  accept() {}
  send(d) { this.autre.recus.push(JSON.parse(d)); this.autre.dispatchEvent(Object.assign(new Event("message"), { data: d })); }
  close() { if (this.ferme) return; this.ferme = this.autre.ferme = true; this.autre.dispatchEvent(new Event("close")); this.dispatchEvent(new Event("close")); }
  recus = [];
}
globalThis.WebSocketPair = class { constructor() { this[0] = new Prise(); this[1] = new Prise(); this[0].autre = this[1]; this[1].autre = this[0]; } };
const Origine = globalThis.Response;
globalThis.Response = class extends Origine {
  constructor(corps, o = {}) {
    super(corps, o.status === 101 ? {} : o);
    if (o.status === 101) { Object.defineProperty(this, "status", { value: 101 }); this.webSocket = o.webSocket; }
  }
};

export class Memoire {
  donnees = new Map(); alarme = null;
  async get(k) { return structuredClone(this.donnees.get(k)); }
  async put(k, v) { this.donnees.set(k, structuredClone(v)); }
  async delete(k) { return this.donnees.delete(k); }
  async setAlarm(t) { this.alarme = t; }
  async deleteAlarm() { this.alarme = null; }
}

/** Un faux Internet. `ia` décide des réponses de l'IA. */
export function brancher({ twilio = () => [201, { sid: "CA1" }] } = {}) {
  const appels = [];
  globalThis.fetch = async (url, o = {}) => {
    url = String(url);
    const rep = (s, c) => new Response(JSON.stringify(c), { status: s });
    if (url.includes("api.twilio.com")) {
      const champs = Object.fromEntries(new URLSearchParams(o.body ?? ""));
      appels.push({ url, methode: o.method, champs });
      return rep(...twilio(url, champs));
    }
    if (url.includes("geocoding-api")) return rep(200, url.includes("Nullepart") ? {} : { results: [{ name: "Lille", latitude: 50.6, longitude: 3.06 }] });
    if (url.includes("api.open-meteo")) return rep(200, { current: { temperature_2m: -1.2, weather_code: 61 }, daily: { temperature_2m_max: [6.4], precipitation_probability_max: [70] } });
    throw new Error("Internet interdit pendant les tests : " + url);
  };
  return appels;
}

export const signer = (url, champs = {}) => createHmac("sha1", SECRETS.TWILIO_AUTH_TOKEN)
  .update(url + Object.keys(champs).sort().map((k) => k + champs[k]).join("")).digest("base64");
