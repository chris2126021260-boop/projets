// Règles du pupitre : verrouillages, départ forcé, réglage du nombre de trains.
import test from 'node:test';
import assert from 'node:assert/strict';
import { construireTrace } from '../jeu/js/moteur/trace.js';
import { Automate, PAS_TEMPS } from '../jeu/js/moteur/automate.js';
import { PiloteAuto } from '../jeu/js/moteur/pilote-auto.js';
import { alea, verifierPositions, attraction } from './outils.js';

test('un départ forcé sur un bloc occupé arrête tout et ne fait pas bouger le train', () => {
  const att = attraction('silver-star');
  const a = new Automate(att, construireTrace(att), { hasard: alea(3) });
  const auto = new PiloteAuto(a, 0.5);
  let essais = 0;
  for (let i = 0; i < 1800 / PAS_TEMPS && essais < 3; i++) {
    a.pas(PAS_TEMPS);
    const pretMaisOccupe = a.marche && a.quai.manque() === null && a.quai.montes > 0 && !a.libre(a.quai.blocSuivant);
    if (!pretMaisOccupe) { auto.pas(PAS_TEMPS); continue; }
    const train = a.quai.train;
    const s = train.s;
    assert.equal(a.quai.depart(), 'bloc-occupe');
    assert.equal(a.arret, 'securite');
    assert.equal(a.quai.train, train);
    assert.notEqual(a.reset(), null, 'le Reset immédiat est refusé');
    for (let j = 0; j < 90 / PAS_TEMPS; j++) a.pas(PAS_TEMPS);
    assert.equal(train.s, s);
    assert.equal(a.reset(), null);
    for (let j = 0; j < 3 / PAS_TEMPS; j++) a.pas(PAS_TEMPS);
    essais++;
  }
  assert.equal(essais, 3);
});

test('les verrouillages du quai', () => {
  const att = attraction('wodan');
  const a = new Automate(att, construireTrace(att), { hasard: alea(2) });
  const q = a.quai;
  const avancer = (s) => { for (let i = 0; i < s / PAS_TEMPS; i++) a.pas(PAS_TEMPS); };
  assert.equal(q.depart(), 'harnais-ouverts');
  assert.equal(q.ouvrirBarrieres(), null);
  assert.equal(q.verrouiller(), 'barrieres-ouvertes');
  assert.equal(q.depart(), 'barrieres-ouvertes');
  avancer(40);
  assert.equal(q.montes, 24);
  q.fermerBarrieres(); avancer(2);
  assert.equal(q.verrouiller(), null);
  assert.equal(q.ouvrirBarrieres(), 'harnais-verrouilles', 'pas de barrières ouvertes sur un train verrouillé');
  avancer(2.5);
  assert.equal(q.depart(), null);
  avancer(5);
  assert.equal(q.ouvrirBarrieres(), 'pas-de-train');
});

test('le nombre de trains se règle dans le fichier de données', () => {
  for (const [id, trains] of [['poseidon', 20], ['arthur', 9]]) {
    const att = { ...attraction(id), trains };
    const a = new Automate(att, construireTrace(att), { hasard: alea(4) });
    const auto = new PiloteAuto(a, 0.7);
    let departs = 0;
    a.signaler = (t) => { if (t === 'depart') departs++; };
    for (let i = 0; i < 1800 / PAS_TEMPS; i++) { a.pas(PAS_TEMPS); auto.pas(PAS_TEMPS); if (i % 40 === 0) verifierPositions(a); }
    assert.ok(departs > 30, `${id} : ${departs} départs`);
  }
  const trop = { ...attraction('wodan'), trains: 5 };
  assert.throws(() => new Automate(trop, construireTrace(trop)), /au moins un bloc libre/);
});
