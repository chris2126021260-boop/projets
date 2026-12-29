// Point d'entrée : prépare les dix attractions, passe d'une vue à l'autre et fait tourner la boucle.
import { ATTRACTIONS } from './donnees/attractions.js';
import { QUARTIERS } from './donnees/parc.js';
import { construireTrace } from './moteur/trace.js';
import { Automate } from './moteur/automate.js';
import { PiloteAuto } from './moteur/pilote-auto.js';
import { reglages, enregistrer, effacerStats } from './sauvegarde.js';
import * as son from './son.js';
import { Plan } from './vue/plan.js';
import { Cabine } from './vue/cabine.js';
import { Livre } from './vue/livre.js';
import { Visiteur } from './vue/visiteur.js';

const $ = (s) => document.querySelector(s);
const entier = (n) => Math.round(n).toLocaleString('fr-FR');

// Les attractions tournent dès l'ouverture : quelques minutes simulées répartissent les trains.
const parc = new Map();
for (const attraction of ATTRACTIONS) {
  const trace = construireTrace(attraction);
  const automate = new Automate(attraction, trace);
  parc.set(attraction.id, { attraction, trace, automate, auto: new PiloteAuto(automate, 1.2) });
}
function avancerSeule({ automate, auto }, duree) {
  automate.avancer(duree);
  auto.pas(duree);
}
for (const p of parc.values()) for (let t = 0; t < 90; t += 0.1) avancerSeule(p, 0.1);

// --- Vues -----------------------------------------------------------------------------------------

const VUES = ['plan', 'cabine', 'visite', 'livre', 'reglages'];
let pile = ['plan'];
let bilan = null;
let choix = null;
let quartierChoisi = null;

const plan = new Plan($('#carte'), parc, { choisir });
const cabine = new Cabine();
const visiteur = new Visiteur();
const livre = new Livre(parc, piloter, visiter);

function montrer(vue) {
  for (const v of VUES) $(`#${v}`).hidden = v !== vue;
}

function aller(vue) {
  pile.push(vue);
  montrer(vue);
}

/** Retour d'une vue. Renvoie faux sur le plan, pour qu'Android quitte l'application. */
function retour() {
  if (pile.length < 2) {
    if (choix) { choisir(null); return true; }
    return false;
  }
  const quittee = pile.pop();
  if (quittee === 'cabine') { bilan = cabine.fermer(); actualiserVolet(); }
  if (quittee === 'visite') visiteur.fermer();
  montrer(pile[pile.length - 1]);
  return true;
}

function piloter(id) {
  pile = ['plan']; // « Plan » ramène toujours au parc
  if (cabine.a) cabine.fermer();
  bilan = null;
  choisir(id);
  aller('cabine');
  cabine.ouvrir(parc.get(id), plan);
}

/** Entrer dans l'attraction en simple visiteur, et monter à bord. */
function visiter(id) {
  pile = ['plan']; // « Plan » ramène toujours au parc
  if (cabine.a) cabine.fermer();
  bilan = null;
  choisir(id);
  aller('visite');
  visiteur.ouvrir(parc.get(id), plan);
}

// --- Plan : quartiers et volet de l'attraction choisie ----------------------------------------------

const quartiers = [...new Set(ATTRACTIONS.map((a) => a.quartier))];
$('#quartiers').innerHTML = quartiers.map((q) => `<button data-q="${q}" aria-pressed="false"><i style="background:${QUARTIERS[q].couleur}"></i>${QUARTIERS[q].nom}</button>`).join('');
$('#quartiers').addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]')?.dataset.q;
  if (!q) return;
  const ids = ATTRACTIONS.filter((a) => a.quartier === q).map((a) => a.id);
  choisir(ids.length === 1 ? ids[0] : null, q);
  if (ids.length > 1) plan.viser(ids);
});

function choisir(id, quartier = null) {
  choix = id;
  plan.choix = id;
  if (bilan && bilan.id !== id) bilan = null;
  quartierChoisi = id ? parc.get(id).attraction.quartier : quartier;
  document.querySelectorAll('#quartiers button').forEach((b) => {
    const actif = b.dataset.q === quartierChoisi;
    b.setAttribute('aria-pressed', actif);
    if (actif) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  actualiserVolet();
  if (id) plan.viser([id]);
}

function actualiserVolet() {
  const volet = $('#volet');
  volet.classList.toggle('ouvert', !!choix);
  $('#plan').classList.toggle('volet-ouvert', !!choix);
  if (choix) {
    const { attraction: a } = parc.get(choix);
    volet.style.setProperty('--q', QUARTIERS[a.quartier].couleur);
    const fin = bilan && `<p class="bilan">Fin de poste : ${entier(bilan.visiteurs)} visiteurs embarqués en ${bilan.departs} départ${bilan.departs > 1 ? 's' : ''}, ${Math.max(1, Math.round(bilan.duree / 60))} min.${bilan.imprevus ? ` ${bilan.imprevus} imprévu${bilan.imprevus > 1 ? 's' : ''} résolu${bilan.imprevus > 1 ? 's' : ''}.` : ''}</p>`;
    volet.innerHTML = `${fin || ''}<button class="bouton-clair" data-fermer>Fermer</button><h2>${a.nom}</h2>
      <p class="sous">${QUARTIERS[a.quartier].nom}, ${a.annee}. ${a.type}.</p>
      <dl><div><dt>${a.vehicule === 'bateau' ? 'Bateaux' : 'Trains'}</dt><dd>${a.trains}</dd></div>
        <div><dt>File</dt><dd data-file></dd></div><div><dt>Attente</dt><dd data-attente></dd></div><div><dt>Débit par heure</dt><dd data-debit></dd></div></dl>
      <div class="actions"><button class="principal" data-piloter>Prendre le poste</button><button class="principal clair" data-visiter>Monter à bord</button><button class="bouton-clair" data-fiche>Fiche</button></div>`;
    actualiserMesures();
  }
  const paysage = matchMedia('(orientation: landscape) and (max-height: 620px)').matches;
  plan.margeBas = choix && !paysage ? volet.offsetHeight : 0;
  plan.margeDroite = choix && paysage ? volet.offsetWidth : 0;
  $('#quartiers').style.bottom = choix && !paysage ? `${volet.offsetHeight + 10}px` : '';
}

function actualiserMesures() {
  const v = $('#volet');
  const file = v.querySelector('[data-file]');
  if (!choix || !file) return;
  const q = parc.get(choix).automate.quai;
  file.textContent = entier(q.file);
  v.querySelector('[data-attente]').textContent = `${Math.round(q.attente())} min`;
  v.querySelector('[data-debit]').textContent = entier(q.debit());
}

$('#volet').addEventListener('click', (e) => {
  if (e.target.closest('[data-fermer]')) { choisir(null); return; }
  if (e.target.closest('[data-piloter]')) piloter(choix);
  if (e.target.closest('[data-visiter]')) visiter(choix);
  if (e.target.closest('[data-fiche]')) { aller('livre'); livre.ouvrir(choix); }
});

// --- Boutons communs et réglages ----------------------------------------------------------------------

document.querySelectorAll('[data-retour]').forEach((b) => b.addEventListener('click', retour));
document.querySelectorAll('[data-aller]').forEach((b) => b.addEventListener('click', () => {
  aller(b.dataset.aller);
  if (b.dataset.aller === 'livre') livre.ouvrir(null);
  else afficherReglages();
}));
$('#fiche-poste').addEventListener('click', () => { const { id } = cabine.att; aller('livre'); livre.ouvrir(id); });

function afficherReglages() {
  document.querySelectorAll('[data-reglage]').forEach((c) => { c.checked = c.dataset.reglage === 'son' ? !reglages.muet : reglages[c.dataset.reglage]; });
  $('#effacer').textContent = 'Effacer';
  $('#effacer').classList.remove('sur');
}
document.querySelectorAll('[data-reglage]').forEach((c) => c.addEventListener('change', () => {
  if (c.dataset.reglage === 'son') { son.reveiller(); son.couper(!c.checked); } else reglages[c.dataset.reglage] = c.checked;
  enregistrer();
}));
$('#effacer').addEventListener('click', () => {
  const b = $('#effacer');
  if (!b.classList.contains('sur')) { b.classList.add('sur'); b.textContent = 'Confirmer'; return; }
  effacerStats();
  b.classList.remove('sur');
  b.textContent = 'Effacées';
});
document.addEventListener('pointerdown', () => son.reveiller(), { once: true });
window.addEventListener('resize', actualiserVolet);

// --- Boucle -------------------------------------------------------------------------------------------

let avant = performance.now();
let prochaineMesure = 0;
let actif = true;

function image(t) {
  if (!actif) return;
  requestAnimationFrame(image);
  const dt = Math.min(0.1, (t - avant) / 1000);
  avant = t;
  const vue = pile[pile.length - 1];
  // Pendant qu'on lit une fiche depuis la cabine, l'attraction est en pause : rien ne se perd.
  if (vue === 'cabine') cabine.image(dt);
  if (vue === 'visite') visiteur.image(dt);
  if (vue !== 'plan') return;
  for (const p of parc.values()) avancerSeule(p, dt);
  plan.dessiner(dt);
  if (t > prochaineMesure) { prochaineMesure = t + 500; actualiserMesures(); }
}

function suspendre() {
  if (!actif) return;
  actif = false;
  enregistrer();
  son.ambiance({});
  son.trajet({});
  son.endormir();
}

function reprendre() {
  if (actif) return;
  actif = true;
  avant = performance.now();
  if (['cabine', 'visite'].includes(pile[pile.length - 1])) son.reveiller();
  requestAnimationFrame(image);
}

document.addEventListener('visibilitychange', () => (document.hidden ? suspendre() : reprendre()));

// Appelées par l'application Android.
window.operateurRetour = retour;
window.operateurPause = suspendre;
window.operateurReprise = reprendre;
window.operateur = { parc, plan, cabine, visiteur, piloter, visiter }; // pour les essais

document.fonts.ready.then(() => { plan.cache.zoom = 0; });
requestAnimationFrame(image);
