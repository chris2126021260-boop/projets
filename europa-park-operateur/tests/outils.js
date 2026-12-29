// Outils communs aux essais.
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { construireTrace } from '../jeu/js/moteur/trace.js';
import { PAS_TEMPS } from '../jeu/js/moteur/automate.js';

export const attraction = (id) => ATTRACTIONS.find((a) => a.id === id);
export const TRACES = new Map(ATTRACTIONS.map((a) => [a.id, construireTrace(a)]));
export const repeter = (secondes, f) => { for (let i = 0; i < secondes / PAS_TEMPS; i++) f(i); };

/** Hasard reproductible : un essai qui échoue peut être rejoué à l'identique. */
export function alea(graine) {
  return () => {
    graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Contrôle indépendant de l'automate : calculé seulement à partir des positions. */
export function verifierPositions(a) {
  const L = a.trace.L;
  const occupe = new Map();
  for (const t of a.trains) {
    const vus = new Set();
    for (let d = -a.lt / 2; d <= a.lt / 2; d += 0.5) {
      const s = (((t.s + d) % L) + L) % L;
      vus.add(a.blocs.findIndex((b) => s >= b.s0 && s < b.s1));
    }
    for (const i of vus) {
      assert.ok(!occupe.has(i), `${a.att.nom} : trains ${occupe.get(i)} et ${t.no} dans le bloc « ${a.blocs[i]?.nom} »`);
      occupe.set(i, t.no);
    }
  }
}
