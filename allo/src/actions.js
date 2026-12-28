// Ce que l'IA a le droit de faire. Elle ne fait que PROPOSER : le code pose la question,
// et rien ne s'exécute tant que la personne n'a pas dit oui.

import { direDate, direHeure } from "./temps.js";

export const normaliser = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

const HEURE = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Vérifie une proposition de l'IA. Renvoie une action propre, ou null. */
export function verifier(brut, taches) {
  if (!brut || typeof brut !== "object") return null;
  switch (brut.action) {
    case "rappel": {
      const minutes = Math.round(Number(brut.minutes));
      return minutes >= 1 && minutes <= 120 ? { action: "rappel", minutes } : null;
    }
    case "changer_heure": {
      const m = HEURE.exec(String(brut.heure ?? ""));
      return m ? { action: "changer_heure", heure: `${m[1].padStart(2, "0")}:${m[2]}` } : null;
    }
    case "activer_reveil":
    case "desactiver_reveil":
    case "sauter_prochain":
      return { action: brut.action };
    case "ajouter_tache": {
      const texte = String(brut.texte ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
      const date = DATE.test(brut.date ?? "") && !Number.isNaN(Date.parse(brut.date)) ? brut.date : null;
      return texte ? { action: "ajouter_tache", texte, date } : null;
    }
    case "cocher_tache": {
      const tache = taches[Number(brut.numero) - 1];
      return tache ? { action: "cocher_tache", id: tache.id, texte: tache.texte } : null;
    }
    default: return null;
  }
}

export function question(a) {
  switch (a.action) {
    case "rappel": return `Je te rappelle dans ${a.minutes} minute${a.minutes > 1 ? "s" : ""}, c'est bien ça ?`;
    case "changer_heure": return `Je mets ton réveil à ${direHeure(a.heure)}, d'accord ?`;
    case "activer_reveil": return "J'active ton réveil, d'accord ?";
    case "desactiver_reveil": return "Je désactive ton réveil jusqu'à ce que tu le remettes. Tu es d'accord ?";
    case "sauter_prochain": return "Je saute ton prochain réveil, et seulement celui-là. D'accord ?";
    case "ajouter_tache": return `J'ajoute « ${a.texte} »${a.date ? ` pour le ${direDate(a.date)}` : ""}. C'est bon ?`;
    case "cocher_tache": return `Je raye « ${a.texte} » de ta liste. C'est bon ?`;
  }
}

/** "oui", "non", ou null si la réponse n'est ni l'un ni l'autre. Dans le doute : null, donc rien ne se fait. */
export function reponse(texte) {
  const t = normaliser(texte).replace(/[.,!?;:«»"]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(euh |ah |oh |ben |bah )*(non|nan|annule|laisse tomber|surtout pas|pas du tout|arrete)\b/.test(t)) return "non";
  if (/\b(mais|plutot|sauf|attends|pas|non|en fait|finalement|annule)\b/.test(t)) return null;
  if (/^(euh |ah |oh |ben |bah )*(oui|ouais|ouai|ok|okay|d'accord|vas-y|vas y|c'est bon|c'est ca|exact|exactement|parfait|je confirme|confirme|bien sur|yes|allez|absolument|tout a fait)\b/.test(t)) return "oui";
  return null;
}

const MOTS = { une: 1, deux: 2, trois: 3, cinq: 5, dix: 10, quinze: 15, vingt: 20, trente: 30, quarante: 40, soixante: 60 };

/** « Rappelle-moi dans dix minutes » est compris sans IA : ça marche même si elle est en panne. */
export function rappelDirect(texte) {
  const t = normaliser(texte);
  if (!/\b(rappel\w*|laisse[- ]moi|encore|redonne)\b/.test(t) || /\bheures?\b/.test(t.replace(/demi[- ]heure|quart d'heure/g, ""))) return null;
  if (/quart d'heure/.test(t)) return { action: "rappel", minutes: 15 };
  if (/demi[- ]heure/.test(t)) return { action: "rappel", minutes: 30 };
  const m = /\b(\d{1,3}|[a-z]+) (?:petites? )?minutes?\b/.exec(t);
  const minutes = m && (Number(m[1]) || MOTS[m[1]]);
  return minutes >= 1 && minutes <= 120 ? { action: "rappel", minutes } : null;
}
