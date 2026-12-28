// Le standard téléphonique : garde les réglages, sonne à l'heure et suit les appels.
// C'est un Durable Object Cloudflare : un petit serveur unique, avec sa mémoire et son horloge.

import { Conversation } from "./conversation.js";
import { reflechir } from "./cerveau.js";
import { chercherVille, direMeteo } from "./meteo.js";
import { direDate, direHeure, local, prochainReveil } from "./temps.js";
import { DUREE_MAX, TWIML_REFUS, appeler, egal, hmac, manques, relierNumero, signatureValide, twimlConversation } from "./twilio.js";

const MINUTE = 60000;
const ESSAIS = 3; // un réveil sans réponse sonne trois fois
const ENTRE_ESSAIS = 3 * MINUTE;
const TROP_TARD = 30 * MINUTE; // au-delà, un réveil manqué n'a plus de sens
const SESSION = 30 * 24 * 3600 * 1000;
const PAR_DEFAUT = { prenom: "", ville: null, heure: "07:00", jours: [1, 2, 3, 4, 5], actif: false };

class Refus extends Error {
  constructor(message, statut = 400) { super(message); this.statut = statut; }
}
const json = (corps, statut = 200, entetes = {}) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...entetes } });
const twiml = (corps) => new Response(corps, { headers: { "content-type": "text/xml; charset=utf-8" } });
const jetonAuHasard = () => [...crypto.getRandomValues(new Uint8Array(24))].map((o) => o.toString(16).padStart(2, "0")).join("");

export class Standard {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.memoire = ctx.storage;
    this.fuseau = env.FUSEAU || "Europe/Paris";
    this.echecs = new Map(); // adresse → mots de passe ratés
  }

  // ---------- Portes d'entrée ----------

  async fetch(requete) {
    const url = new URL(requete.url);
    try {
      const [, zone, partie, jeton] = url.pathname.split("/");
      if (zone === "relais") return await this.relais(requete, url, partie);
      if (zone === "twilio") return await this.twilio(requete, url, partie, jeton);
      if (zone === "essai") return await this.essai(requete, url);
      if (zone === "api") return await this.api(requete, url, url.pathname.slice(5));
      return new Response("Introuvable", { status: 404 });
    } catch (e) {
      if (!(e instanceof Refus)) console.error(e?.stack ?? e);
      return json({ erreur: e?.message || "Erreur inconnue" }, e instanceof Refus ? e.statut : 500);
    }
  }

  async api(requete, url, route) {
    if (requete.method === "POST") {
      if (requete.headers.get("origin") !== url.origin) throw new Refus("Requête refusée.", 403);
    } else if (requete.method !== "GET") throw new Refus("Méthode inconnue.", 405);
    if (route === "connexion" && requete.method === "POST") return this.connexion(requete, url);
    if (!(await this.connecte(requete))) throw new Refus("Entre ton mot de passe.", 401);
    if (requete.method === "GET") {
      if (route === "etat") return json(await this.etat());
      throw new Refus("Introuvable.", 404);
    }

    const corps = await requete.json().catch(() => ({}));
    await this.memoire.put("base", url.origin);
    switch (route) {
      case "deconnexion": return json({ ok: true }, 200, { "set-cookie": this.cookie("", 0, url) });
      case "reglages": await this.enregistrer(corps); break;
      case "taches": await this.ajouterTache(corps.texte, corps.date); break;
      case "taches/rayer": await this.rayerTache(corps.id); break;
      case "rappel/annuler": await this.changerFile((f) => f.filter((e) => e.id !== corps.id)); break;
      case "sauter/annuler": await this.memoire.delete("sauter"); break;
      case "appeler": await this.exigerTelephone(); await this.lancer("reveil", ESSAIS, true); break;
      case "relier": await this.exigerTelephone(); await relierNumero(this.env, url.origin); await this.memoire.put("relie", true); await this.noter("Le numéro est relié : tu peux appeler Allô."); break;
      default: throw new Refus("Introuvable.", 404);
    }
    await this.planifier();
    return json(await this.etat());
  }

  // ---------- Mot de passe ----------

  async connexion(requete, url) {
    const attendu = this.env.MOT_DE_PASSE ?? "";
    if (attendu.length < 10) throw new Refus("MOT_DE_PASSE est absent ou trop court : mets au moins 10 caractères dans les réglages Cloudflare.", 503);
    const adresse = requete.headers.get("cf-connecting-ip") ?? "?";
    const rate = this.echecs.get(adresse);
    if (rate?.n >= 8 && Date.now() - rate.ts < 15 * MINUTE) throw new Refus("Trop d'essais. Réessaie dans 15 minutes.", 429);
    const { motDePasse } = await requete.json().catch(() => ({}));
    if (!egal(await hmac("SHA-256", "comparer", String(motDePasse ?? "")), await hmac("SHA-256", "comparer", attendu))) {
      this.echecs.set(adresse, { n: (Date.now() - (rate?.ts ?? 0) < 15 * MINUTE ? rate.n : 0) + 1, ts: Date.now() });
      throw new Refus("Mot de passe incorrect.", 401);
    }
    this.echecs.delete(adresse);
    await this.memoire.put("base", url.origin);
    const fin = Date.now() + SESSION;
    return json({ ok: true }, 200, { "set-cookie": this.cookie(`${fin}.${await this.sceau(fin)}`, SESSION / 1000, url) });
  }
  sceau(fin) { return hmac("SHA-256", `session:${this.env.MOT_DE_PASSE}`, String(fin)); }
  cookie(valeur, duree, url) {
    return `allo=${valeur}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${duree}${url.protocol === "https:" ? "; Secure" : ""}`;
  }
  async connecte(requete) {
    if ((this.env.MOT_DE_PASSE ?? "").length < 10) return false;
    const valeur = /(?:^|;\s*)allo=([^;]+)/.exec(requete.headers.get("cookie") ?? "")?.[1] ?? "";
    const point = valeur.indexOf(".");
    const fin = Number(valeur.slice(0, point));
    return fin > Date.now() && egal(valeur.slice(point + 1), await this.sceau(fin));
  }

  // ---------- Réglages et liste ----------

  async reglages() { return { ...PAR_DEFAUT, ...(await this.memoire.get("reglages")) }; }

  async enregistrer(c) {
    const r = await this.reglages();
    if ("prenom" in c) r.prenom = String(c.prenom).replace(/\s+/g, " ").trim().slice(0, 40);
    if ("heure" in c) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.heure)) throw new Refus("Cette heure n'est pas valide.");
      r.heure = c.heure;
    }
    if ("jours" in c) {
      if (!Array.isArray(c.jours)) throw new Refus("Ces jours ne sont pas valides.");
      r.jours = [0, 1, 2, 3, 4, 5, 6].filter((j) => c.jours.includes(j));
    }
    if ("actif" in c) r.actif = Boolean(c.actif);
    if ("ville" in c) {
      const nom = String(c.ville).trim().slice(0, 60);
      if (!nom) r.ville = null;
      else if (nom !== r.ville?.nom) {
        const ville = await chercherVille(nom);
        if (!ville) throw new Refus(`Je ne trouve pas « ${nom} ». Essaie la grande ville la plus proche.`);
        r.ville = ville;
      }
    }
    // Un nouvel horaire annule le « saut » prévu pour l'ancien.
    if ("heure" in c || "jours" in c || "actif" in c) await this.memoire.delete("sauter");
    await this.memoire.put("reglages", r);
  }

  async taches() { return (await this.memoire.get("taches")) ?? []; }
  async tachesDuJour() {
    const { date } = local(Date.now(), this.fuseau);
    return (await this.taches()).filter((t) => !t.date || t.date <= date);
  }
  async ajouterTache(texte, date) {
    texte = String(texte ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!texte) throw new Refus("Écris ce que tu as à faire.");
    const liste = await this.taches();
    if (liste.length >= 50) throw new Refus("Ta liste est pleine (50 lignes).");
    liste.push({ id: crypto.randomUUID(), texte, date: /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : null });
    await this.memoire.put("taches", liste);
  }
  async rayerTache(id) { await this.memoire.put("taches", (await this.taches()).filter((t) => t.id !== id)); }

  async noter(texte) {
    const journal = (await this.memoire.get("journal")) ?? [];
    await this.memoire.put("journal", [{ ts: Date.now(), texte }, ...journal].slice(0, 30));
  }

  async etat() {
    const r = await this.reglages();
    const n = this.env.MON_NUMERO ?? "";
    const sauter = (await this.memoire.get("sauter")) ?? "";
    return {
      ...r, ville: r.ville?.nom ?? "",
      taches: await this.taches(),
      file: ((await this.memoire.get("file")) ?? []).filter((e) => e.type !== "verifier"),
      prochain: (await this.memoire.get("prochain")) ?? null,
      sauter: sauter >= local(Date.now(), this.fuseau).date ? sauter : null,
      journal: (await this.memoire.get("journal")) ?? [],
      manques: manques(this.env),
      numeroIA: manques(this.env).length ? null : this.env.TWILIO_NUMERO,
      monNumero: n.length > 6 ? `${n.slice(0, 3)}\u00a0…\u00a0${n.slice(-2)}` : "",
      relie: Boolean(await this.memoire.get("relie")),
      cerveau: this.env.ANTHROPIC_API_KEY ? "Claude" : "l'IA gratuite de Cloudflare",
      fuseau: this.fuseau,
    };
  }

  // ---------- L'horloge ----------

  async changerFile(f) { await this.memoire.put("file", f((await this.memoire.get("file")) ?? [])); }
  programmer(type, dans, essai = 1, jeton) {
    return this.changerFile((f) => [...f, { id: crypto.randomUUID(), ts: Date.now() + dans, type, essai, jeton }]);
  }

  /** Règle l'alarme sur ce qui vient en premier : le réveil ou un rappel. */
  async planifier() {
    const maintenant = Date.now();
    const prochain = prochainReveil(await this.reglages(), await this.memoire.get("sauter"), maintenant, this.fuseau);
    await this.memoire.put("prochain", prochain);
    const file = (await this.memoire.get("file")) ?? [];
    const premier = Math.min(prochain ?? Infinity, ...file.map((e) => e.ts));
    if (premier === Infinity) await this.memoire.deleteAlarm();
    else await this.memoire.setAlarm(Math.max(premier, maintenant + 100));
  }

  async alarm() {
    const maintenant = Date.now();
    const prochain = await this.memoire.get("prochain");
    const file = (await this.memoire.get("file")) ?? [];
    const dus = file.filter((e) => e.ts <= maintenant);
    if (prochain && prochain <= maintenant) dus.push({ ts: prochain, type: "reveil", essai: 1 });
    // D'abord retirer, ensuite appeler : même en cas de panne, personne n'est appelé en double.
    await this.memoire.put("file", file.filter((e) => e.ts > maintenant));
    await this.planifier();

    for (const e of dus.filter((e) => e.type === "verifier")) await this.cloreAppel(e.jeton, "sans nouvelles");
    // Deux sonneries en même temps ? Une seule suffit.
    const e = dus.filter((e) => e.type !== "verifier").sort((a, b) => a.essai - b.essai)[0];
    if (e) {
      if (maintenant - e.ts > TROP_TARD) await this.noter("Un appel prévu a été sauté : il était trop en retard.");
      else {
        try { await this.lancer(e.type, e.essai); } catch (erreur) {
          await this.noter(`Appel impossible. ${erreur.message}`);
          if (e.essai < ESSAIS && !(erreur instanceof Refus)) await this.programmer(e.type, MINUTE, e.essai + 1);
        }
      }
    }
    await this.planifier();
  }

  // ---------- Les appels ----------

  async exigerTelephone() {
    const l = manques(this.env);
    if (l.length) throw new Refus(`Le téléphone n'est pas encore branché. Il manque : ${l.join(" ; ")}.`);
  }

  /** Garde-fou de budget : un nombre maximum d'appels par jour, dans les deux sens. */
  async compter() {
    const { date } = local(Date.now(), this.fuseau);
    const c = await this.memoire.get("compteur");
    const n = (c?.date === date ? c.n : 0) + 1;
    const max = Number(this.env.APPELS_MAX) || 10;
    if (n > max) throw new Refus(`Limite de ${max} appels par jour atteinte.`, 429);
    await this.memoire.put("compteur", { date, n });
  }

  async ouvrirAppel(type, essai) {
    const jeton = jetonAuHasard();
    await this.memoire.put(`appel:${jeton}`, { type, essai, cree: Date.now(), reveille: false, clos: false });
    // Filet de sécurité si Twilio ne donne jamais la fin de l'appel.
    await this.programmer("verifier", (DUREE_MAX + 90) * 1000, 1, jeton);
    return jeton;
  }

  async lancer(type, essai, demande = false) {
    await this.exigerTelephone();
    const base = await this.memoire.get("base");
    if (!base) throw new Refus("Ouvre d'abord la page de réglages une fois.");
    await this.compter();
    const jeton = await this.ouvrirAppel(type, essai);
    try { await appeler(this.env, base, jeton); } catch (e) {
      await this.memoire.delete(`appel:${jeton}`);
      throw e;
    }
    await this.noter(type === "rappel" ? "Allô te rappelle." : essai > 1 && !demande ? `Allô t'appelle (essai ${essai}).` : "Allô t'appelle.");
  }

  /** Fin d'un appel sortant : si la personne n'a pas parlé, on recommence un peu plus tard. */
  async cloreAppel(jeton, raison) {
    const cle = `appel:${jeton}`;
    const a = await this.memoire.get(cle);
    if (!a) return;
    await this.memoire.delete(cle);
    if (a.type === "entrant" || a.reveille) return;
    if (a.essai < ESSAIS) {
      await this.noter(`Pas de réponse (${raison}). Nouvel essai dans 3 minutes.`);
      await this.programmer(a.type, ENTRE_ESSAIS, a.essai + 1);
    } else await this.noter(`Pas de réponse (${raison}).`);
    await this.planifier();
  }

  async twilio(requete, url, partie, jeton) {
    if (requete.method !== "POST") throw new Refus("Introuvable.", 404);
    const champs = Object.fromEntries(new URLSearchParams(await requete.text()));
    if (!(await signatureValide(this.env, requete.headers.get("x-twilio-signature"), url.href, champs))) throw new Refus("Signature refusée.", 403);

    if (partie === "etat") {
      const raisons = { busy: "occupé ou refusé", "no-answer": "ça a sonné dans le vide", failed: "échec de l'appel", canceled: "appel annulé", completed: "décroché, mais personne n'a parlé" };
      if (raisons[champs.CallStatus]) await this.cloreAppel(jeton, raisons[champs.CallStatus]);
      return new Response(null, { status: 204 });
    }
    if (partie === "entrant") {
      if (champs.From !== this.env.MON_NUMERO) return twiml(TWIML_REFUS); // Allô ne parle qu'à toi
      try { await this.compter(); } catch { return twiml(TWIML_REFUS); }
      const nouveau = await this.ouvrirAppel("entrant", 1);
      await this.planifier();
      await this.noter("Tu as appelé Allô.");
      return twiml(twimlConversation(url.origin, nouveau));
    }
    throw new Refus("Introuvable.", 404);
  }

  /** La voix de l'appel, transformée en texte par Twilio, arrive ici. */
  async relais(requete, url, jeton) {
    if (requete.headers.get("upgrade") !== "websocket") throw new Refus("Introuvable.", 404);
    const cle = `appel:${jeton}`;
    const appel = await this.memoire.get(cle);
    // Twilio signe l'adresse telle qu'elle a été donnée : en wss://
    const signee = await signatureValide(this.env, requete.headers.get("x-twilio-signature"), url.href.replace(/^http/, "ws"));
    if (!appel || appel.pris || Date.now() - appel.cree > 3 * MINUTE || !signee) throw new Refus("Appel inconnu.", 403);
    await this.memoire.put(cle, { ...appel, pris: true });
    return this.converser(appel.type, async () => {
      const a = await this.memoire.get(cle);
      if (a) await this.memoire.put(cle, { ...a, reveille: true });
      if (appel.type !== "entrant") await this.noter("Tu as répondu.");
    });
  }

  /** Le même Allô, sans téléphone : le navigateur écoute et parle à la place de Twilio. */
  async essai(requete, url) {
    if (requete.headers.get("upgrade") !== "websocket") throw new Refus("Introuvable.", 404);
    if (requete.headers.get("origin") !== url.origin || !(await this.connecte(requete))) throw new Refus("Entre ton mot de passe.", 401);
    return this.converser("reveil", async () => {});
  }

  converser(type, reveille) {
    const [client, serveur] = Object.values(new WebSocketPair());
    serveur.accept();
    let meteo;
    const hote = {
      contexte: async () => {
        const r = await this.reglages();
        meteo ??= await direMeteo(r.ville, this.fuseau) ?? "";
        const prochain = await this.memoire.get("prochain");
        const quand = prochain && local(prochain, this.fuseau);
        return {
          prenom: r.prenom, maintenant: local(Date.now(), this.fuseau), meteo, taches: await this.tachesDuJour(),
          reveil: quand ? `prévu ${direDate(quand.date)} à ${quand.heure}` : `désactivé (dernière heure réglée : ${r.heure})`,
        };
      },
      penser: (contexte, messages) => reflechir(this.env, contexte, messages),
      executer: (a) => this.executer(a),
      reveille,
      repondeur: () => {},
    };
    const conversation = new Conversation({
      type, hote,
      envoyer: (m) => { try { serveur.send(JSON.stringify(m)); } catch { /* déjà raccroché */ } },
      fermer: () => setTimeout(() => { try { serveur.close(1000); } catch { /* déjà fermé */ } }, 1000),
    });
    serveur.addEventListener("message", (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === "error") console.error("Twilio :", m.description);
      conversation.recevoir(m).catch((x) => console.error(x));
    });
    serveur.addEventListener("close", () => conversation.arreter());
    serveur.addEventListener("error", () => conversation.arreter());
    conversation.demarrer().catch((x) => { console.error(x); conversation.terminer(); });
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Appelé uniquement après un « oui ». Renvoie la phrase à prononcer. */
  async executer(a) {
    try {
      switch (a.action) {
        case "rappel":
          await this.exigerTelephone();
          await this.programmer("rappel", a.minutes * MINUTE);
          await this.planifier();
          return `C'est noté, je te rappelle dans ${a.minutes} minute${a.minutes > 1 ? "s" : ""}. Tu peux raccrocher.`;
        case "changer_heure":
          await this.enregistrer({ heure: a.heure, actif: true });
          break;
        case "activer_reveil": await this.enregistrer({ actif: true }); break;
        case "desactiver_reveil":
          await this.enregistrer({ actif: false });
          await this.planifier();
          return "C'est fait, ton réveil est désactivé.";
        case "sauter_prochain": {
          const prochain = await this.memoire.get("prochain");
          if (!prochain) return "Tu n'as pas de réveil prévu.";
          await this.memoire.put("sauter", local(prochain, this.fuseau).date);
          break;
        }
        case "ajouter_tache": await this.ajouterTache(a.texte, a.date); return "C'est ajouté à ta liste.";
        case "cocher_tache": await this.rayerTache(a.id); return "C'est rayé.";
      }
      await this.planifier();
      const prochain = await this.memoire.get("prochain");
      if (!prochain) return "C'est fait, mais aucun jour n'est choisi pour ton réveil. Ouvre la page pour en choisir un.";
      const l = local(prochain, this.fuseau);
      return `C'est fait. Prochain réveil ${direDate(l.date)} à ${direHeure(l.heure)}.`;
    } catch (e) {
      if (e instanceof Refus) return e.message.startsWith("Le téléphone") ? "Je ne peux pas te rappeler : le téléphone n'est pas encore branché." : e.message;
      throw e;
    }
  }
}
