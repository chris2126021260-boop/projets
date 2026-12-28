// Une conversation, du « bonjour » au raccroché. Le téléphone (Twilio) et l'essai dans le
// navigateur parlent le même langage : du texte entre, du texte sort.

import { normaliser, question, rappelDirect, reponse, verifier } from "./actions.js";
import { direDate, direHeure } from "./temps.js";
import { DUREE_MAX } from "./twilio.js";

const REPONDEUR = /messagerie|repondeur|boite vocale|laisse[rz]? (un|votre|moi un) message|apres le (bip|signal)|correspondant|n'est pas (disponible|joignable)/;
const PAS_REVEILLE = /^(oui )?(allo|hein|quoi|euh|hum|m+h*)( (oui|allo))?$/;
const AU_REVOIR = /\b(au revoir|raccroche|a plus tard|a demain|bonne journee|bonne nuit|ciao)\b/;

/** Durée approximative d'une phrase prononcée. */
export const dureeParole = (texte) => 1200 + texte.length * 75;

export function accueil(type, { prenom, maintenant, meteo, taches }) {
  const nom = prenom ? ` ${prenom}` : "";
  if (type === "entrant") return `Bonjour${nom} ! Ici Allô, ton assistant. Je suis une intelligence artificielle. Je t'écoute.`;
  const debut = type === "rappel"
    ? `Re-bonjour${nom} ! C'est Allô, ton assistant IA, comme promis. Il est ${direHeure(maintenant.heure)}.`
    : `Bonjour${nom} ! Ici Allô, ton assistant. Je suis une intelligence artificielle. Il est ${direHeure(maintenant.heure)}, on est ${direDate(maintenant.date)}.`;
  const dites = taches.slice(0, 5).map((t) => t.texte);
  const reste = taches.length - dites.length;
  const programme = !dites.length ? "Tu n'as rien de noté pour aujourd'hui."
    : `Sur ta liste : ${reste > 0 ? dites.join(", ") : dites.length > 1 ? `${dites.slice(0, -1).join(", ")} et ${dites.at(-1)}` : dites[0]}`
      + `${reste > 0 ? `, et encore ${reste} autre${reste > 1 ? "s" : ""}` : ""}.`;
  return [debut, meteo, programme, "Dis-moi que tu es bien réveillé, ou pose-moi une question."].filter(Boolean).join(" ");
}

export class Conversation {
  /**
   * hote : { contexte(), penser(contexte, messages), executer(action), reveille(), repondeur() }
   * envoyer : reçoit les messages à transmettre au téléphone
   */
  constructor({ type, hote, envoyer, fermer }) {
    Object.assign(this, { type, hote, envoyer, fermer });
    this.messages = [{ role: "user", content: "(Le téléphone vient de décrocher.)" }];
    this.attente = null; // l'action proposée, qui attend un « oui »
    this.tour = 0;
    this.entendus = 0;
    this.debout = false;
    this.finie = false;
    this.relances = 0;
  }

  async demarrer() {
    this.limite = setTimeout(() => this.auRevoir("On arrive à la durée maximale d'un appel. À bientôt !"), (DUREE_MAX - 20) * 1000);
    const contexte = await this.hote.contexte();
    if (!this.finie) this.dire(accueil(this.type, contexte), { interruptible: false });
  }

  async recevoir(m) {
    if (this.finie) return;
    if (m.type === "prompt" && m.last !== false && m.voicePrompt?.trim()) await this.ecouter(m.voicePrompt.trim().slice(0, 1000));
    else if (m.type === "interrupt") this.interrompre(m.utteranceUntilInterrupt);
  }

  async ecouter(texte) {
    const tour = ++this.tour;
    clearTimeout(this.silence);
    this.relances = 0;
    this.entendus++;
    this.ajouter("user", texte);
    const t = normaliser(texte).replace(/[.,!?;:…]/g, " ").replace(/\s+/g, " ").trim();

    if (this.type !== "entrant" && this.entendus <= 2 && REPONDEUR.test(t)) {
      this.hote.repondeur();
      return this.terminer();
    }
    if (PAS_REVEILLE.test(t)) return this.dire("Je suis là ! Alors, bien réveillé ?");
    if (!this.debout) { this.debout = true; await this.hote.reveille(); }

    if (this.attente) {
      const action = this.attente;
      this.attente = null;
      const r = reponse(texte);
      if (r === "oui") return this.dire(await this.hote.executer(action));
      if (r === "non") return this.dire("D'accord, je ne change rien.");
      // Ni oui ni non : la proposition est abandonnée et on continue la discussion.
    }
    if (AU_REVOIR.test(t)) return this.auRevoir("À bientôt, et bonne journée !");

    const direct = rappelDirect(texte);
    if (direct) return this.proposer(direct);

    let r, contexte;
    try {
      contexte = await this.hote.contexte();
      r = await this.hote.penser(contexte, this.messages);
    } catch (e) {
      console.error("IA indisponible :", e?.message);
      if (tour === this.tour) this.dire("Désolé, je n'arrive pas à réfléchir pour l'instant. Tu peux répéter ?");
      return;
    }
    if (tour !== this.tour || this.finie) return; // la personne a repris la parole entre-temps
    if (r.action) {
      const action = verifier(r.action, contexte.taches);
      return action ? this.proposer(action) : this.dire("Ça, je ne peux pas le faire. Tu veux autre chose ?");
    }
    this.dire(r.texte || "Je n'ai pas bien compris. Tu peux répéter ?");
  }

  proposer(action) {
    this.attente = action;
    this.dire(question(action), { interruptible: false });
  }

  dire(texte, { interruptible = true } = {}) {
    if (this.finie) return;
    this.ajouter("assistant", texte);
    this.envoyer({ type: "text", token: texte, last: true, interruptible });
    clearTimeout(this.silence);
    this.silence = setTimeout(() => this.relancer(), dureeParole(texte) + (this.relances ? 10000 : 18000));
  }

  relancer() {
    if (this.relances++) return this.auRevoir("Je ne t'entends plus, je raccroche. À bientôt !");
    this.dire("Tu es toujours là ?");
  }

  auRevoir(texte) {
    this.dire(texte, { interruptible: false });
    clearTimeout(this.silence);
    this.silence = setTimeout(() => this.terminer(), dureeParole(texte));
  }

  /** Ne garde que ce que la personne a vraiment entendu avant de couper la parole. */
  interrompre(entendu) {
    const dernier = this.messages.at(-1);
    if (dernier?.role === "assistant" && entendu?.trim()) dernier.content = `${entendu.trim()}…`;
  }

  /** Les IA veulent une alternance stricte entre les deux voix. */
  ajouter(role, content) {
    const dernier = this.messages.at(-1);
    if (dernier.role === role) dernier.content += ` ${content}`;
    else this.messages.push({ role, content });
    if (this.messages.length > 25) this.messages.splice(1, 2);
  }

  terminer() {
    if (this.finie) return;
    this.envoyer({ type: "end" });
    this.arreter();
    this.fermer();
  }

  arreter() {
    this.finie = true;
    clearTimeout(this.silence);
    clearTimeout(this.limite);
  }
}
