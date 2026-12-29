// Les imprévus : la bonne équipe, dans le bon ordre, et jamais de remise en marche trop tôt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { Automate, PAS_TEMPS } from '../jeu/js/moteur/automate.js';
import { PiloteAuto } from '../jeu/js/moteur/pilote-auto.js';
import { FICHES } from '../jeu/js/moteur/imprevus.js';
import { alea, verifierPositions, TRACES } from './outils.js';

const fiche = (id) => ATTRACTIONS.find((a) => a.id === id);

/** Fait tourner l'attraction jusqu'à ce que l'imprévu voulu soit possible, puis le déclenche. */
function preparer(id, type) {
  const journal = [];
  const a = new Automate(fiche(id), TRACES.get(id), { hasard: alea(41), signaler: (t, d) => journal.push([t, d?.type]) });
  const auto = new PiloteAuto(a, 1);
  a.quai.file = 5000;
  for (let i = 0; i < 1200 / PAS_TEMPS; i++) {
    a.pas(PAS_TEMPS); auto.pas(PAS_TEMPS);
    if (a.temps > 60 && a.imprevus.declencher(type)) return { a, auto, journal };
  }
  throw new Error(`${type} jamais possible sur ${id}`);
}
const attendre = (a, duree) => { for (let t = 0; t < duree; t += PAS_TEMPS) { a.pas(PAS_TEMPS); verifierPositions(a); } };
const vu = (journal, type) => journal.some(([t]) => t === type);

test('intrusion : arrêt d’urgence, sécurité, puis Reset seulement quand la voie est dégagée', () => {
  const { a, journal } = preparer('silver-star', 'intrusion');
  assert.equal(a.quai.depart(), 'intrusion');
  assert.equal(a.imprevus.appeler('securite'), 'arret-dabord');
  a.arretUrgence();
  assert.equal(a.imprevus.appeler('technique'), 'mauvaise-equipe');
  assert.equal(a.imprevus.appeler('securite'), null);
  a.leverUrgence();
  attendre(a, 5);
  assert.equal(a.reset() !== null, true);
  attendre(a, 40);
  assert.equal(a.imprevus.actif, null);
  assert.equal(a.reset(), null);
  assert.ok(!vu(journal, 'imprevu-faute'));
});

test('intrusion sans réaction : l’automate coupe tout seul, et c’est une faute', () => {
  const { a, journal } = preparer('wodan', 'intrusion');
  attendre(a, FICHES.intrusion.delai + 1);
  assert.equal(a.arret, 'securite');
  assert.ok(vu(journal, 'imprevu-faute'));
  attendre(a, 60);
  assert.equal(a.reset(), 'appel'); // toujours personne sur place
});

test('malaise : le train reste à quai, les secours attendent que les harnais soient ouverts', () => {
  const { a } = preparer('euro-mir', 'malaise');
  const { quai: q } = a;
  q.fermerBarrieres();
  attendre(a, 2);
  q.verrouiller();
  attendre(a, 3);
  assert.equal(q.depart(), 'malaise');
  assert.equal(a.imprevus.appeler('secours'), null);
  attendre(a, 25);
  assert.equal(a.imprevus.actif.phase, 'route');
  q.deverrouiller();
  const abord = q.montes;
  attendre(a, 20);
  assert.equal(a.imprevus.actif, null);
  assert.equal(q.montes, abord - 1);
});

test('objet sur la voie : aucun train n’entre dans le bloc avant la fin de l’intervention', () => {
  const { a, auto } = preparer('blue-fire', 'objet');
  const { bloc } = a.imprevus.actif;
  auto.agir = () => false; // personne n'appelle
  for (let i = 0; i < 90 / PAS_TEMPS; i++) { a.pas(PAS_TEMPS); assert.equal(a.occupant(bloc), null); }
  assert.equal(a.imprevus.appeler('technique'), null);
  for (let i = 0; i < 12 / PAS_TEMPS; i++) { a.pas(PAS_TEMPS); assert.equal(a.occupant(bloc), null); }
  attendre(a, 8);
  assert.equal(a.imprevus.actif, null);
  assert.equal(a.imprevus.blocInterdit, -1);
});

test('panne de lift : arrêt immédiat, Reset refusé tant que la technique travaille', () => {
  const { a } = preparer('silver-star', 'panne');
  assert.equal(a.arret, 'securite');
  attendre(a, 12);
  assert.equal(a.reset(), 'appel');
  a.imprevus.appeler('technique');
  attendre(a, 10);
  assert.equal(a.reset(), 'equipe');
  attendre(a, 14);
  assert.equal(a.reset(), null);
});

test('orage : un départ pendant l’alerte déclenche l’arrêt de sécurité', () => {
  const { a, journal } = preparer('poseidon', 'orage');
  const { quai: q } = a;
  for (let i = 0; i < 40 / PAS_TEMPS && q.manque(); i++) {
    if (!q.train) { attendre(a, 1); continue; }
    if (q.descente > 0 && q.cmdHarnais) q.deverrouiller();
    if (q.montes < q.places && q.descente === 0) { if (q.cmdHarnais) q.deverrouiller(); q.ouvrirBarrieres(); } else if (q.descente === 0) { q.fermerBarrieres(); q.verrouiller(); }
    a.pas(PAS_TEMPS);
  }
  assert.equal(q.manque(), null);
  assert.equal(q.depart(), 'bloc-occupe');
  assert.equal(a.arret, 'securite');
  assert.ok(vu(journal, 'imprevu-faute'));
});

test('salissure : personne ne monte avant le nettoyage', () => {
  const { a } = preparer('voltron', 'salissure');
  assert.equal(a.quai.ouvrirBarrieres(), 'salissure');
  a.imprevus.appeler('nettoyage');
  attendre(a, 18);
  assert.equal(a.quai.ouvrirBarrieres(), null);
});

test('pas d’orage pour une attraction couverte', () => {
  for (const id of ['eurosat', 'batavia']) {
    const a = new Automate(fiche(id), TRACES.get(id), { hasard: alea(3) });
    assert.ok(!a.imprevus.possibles().includes('orage'));
  }
});

for (const att of ATTRACTIONS) {
  test(`${att.nom} : quarante minutes d’imprévus, tous résolus par un opérateur attentif`, () => {
    const vus = new Map(); let fautes = 0; let fins = 0; let departs = 0;
    const a = new Automate(att, TRACES.get(att.id), {
      hasard: alea(att.id.length * 31 + 7), incidents: true,
      signaler: (t, d) => { if (t === 'imprevu') vus.set(d.type, (vus.get(d.type) ?? 0) + 1); if (t === 'imprevu-faute') fautes++; if (t === 'imprevu-fin') fins++; if (t === 'depart') departs++; },
    });
    const auto = new PiloteAuto(a, 1);
    for (let i = 0; i < 2400 / PAS_TEMPS; i++) { a.pas(PAS_TEMPS); auto.pas(PAS_TEMPS); if (i % 20 === 0) verifierPositions(a); }
    const total = [...vus.values()].reduce((x, y) => x + y, 0);
    assert.ok(total >= 7, `${total} imprévus en quarante minutes`);
    assert.ok(vus.size >= 3, `${[...vus.keys()]} : pas assez variés`);
    assert.ok(total - fins <= 1, `${total} imprévus, ${fins} résolus`);
    assert.equal(fautes, 0);
    assert.ok(departs > 12, `${departs} départs`);
  });
}
