// Le livre du parc : un sommaire, puis une fiche par attraction, rangées par quartier.
import { ATTRACTIONS } from '../donnees/attractions.js';
import { QUARTIERS } from '../donnees/parc.js';
import { stats, totaux } from '../sauvegarde.js';
import { Synoptique, Profil } from './synoptique.js';

const $ = (s) => document.querySelector(s);
const nombre = (n, unite = '') => (n === null || n === undefined ? 'non publié' : `${n.toLocaleString('fr-FR')}${unite ? ` ${unite}` : ''}`);
const duree = (s) => (s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}`);

export class Livre {
  /** @param parc Map id → { attraction, trace } ; piloter(id) ouvre la cabine, visiter(id) la visite */
  constructor(parc, piloter, visiter) {
    this.parc = parc;
    this.piloter = piloter;
    this.visiter = visiter;
    this.no = 0; // 0 : sommaire
    this.pages = [null, ...ATTRACTIONS.map((a) => a.id)];
    const quartiers = [...new Set(ATTRACTIONS.map((a) => a.quartier))];
    $('#onglets').innerHTML = quartiers.map((q) => `<button data-q="${q}" style="--q:${QUARTIERS[q].couleur}">${QUARTIERS[q].nom.replace('Royaume des ', '')}</button>`).join('');
    $('#onglets').addEventListener('click', (e) => {
      const q = e.target.dataset.q;
      if (q) this.aller(this.pages.findIndex((id) => id && parc.get(id).attraction.quartier === q));
    });
    $('#page-avant').addEventListener('click', () => this.aller(this.no - 1));
    $('#page-apres').addEventListener('click', () => this.aller(this.no + 1));
    $('#page').addEventListener('click', (e) => {
      const b = e.target.closest('[data-page], [data-piloter], [data-visiter]');
      if (b?.dataset.page) this.aller(Number(b.dataset.page));
      if (b?.dataset.piloter) this.piloter(b.dataset.piloter);
      if (b?.dataset.visiter) this.visiter(b.dataset.visiter);
    });
    // Tourner la page d'un geste horizontal.
    let depart = null;
    $('#page').addEventListener('touchstart', (e) => { depart = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
    $('#page').addEventListener('touchend', (e) => {
      if (!depart) return;
      const dx = e.changedTouches[0].clientX - depart[0];
      const dy = e.changedTouches[0].clientY - depart[1];
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) this.aller(this.no + (dx < 0 ? 1 : -1));
      depart = null;
    }, { passive: true });
    window.addEventListener('resize', () => this.dessiner());
  }

  ouvrir(id) { this.aller(id ? this.pages.indexOf(id) : this.no, true); }

  aller(no, forcer = false) {
    if (no < 0 || no >= this.pages.length || (no === this.no && !forcer)) return;
    const page = $('#page');
    page.style.setProperty('--sens', no >= this.no ? '14px' : '-14px');
    this.no = no;
    const id = this.pages[no];
    page.className = id ? 'fiche' : '';
    page.innerHTML = id ? this.fiche(this.parc.get(id)) : this.sommaire();
    page.scrollTop = 0;
    page.offsetWidth; // relance l'animation
    page.classList.add('tourne');
    const quartier = id ? this.parc.get(id).attraction.quartier : null;
    page.style.setProperty('--q', quartier ? QUARTIERS[quartier].couleur : '#888');
    document.querySelectorAll('#onglets button').forEach((b) => b.setAttribute('aria-current', b.dataset.q === quartier));
    $('#page-avant').disabled = no === 0;
    $('#page-apres').disabled = no === this.pages.length - 1;
    $('#numero-page').textContent = `${no + 1} sur ${this.pages.length}`;
    this.traces = null;
    if (id) {
      const { attraction, trace } = this.parc.get(id);
      this.traces = [new Synoptique(page.querySelector('.trace'), attraction, trace, 'papier'), new Profil(page.querySelector('.coupe'), attraction, trace, 'papier')];
      this.dessiner();
    }
  }

  dessiner() {
    if (!this.traces || $('#livre').hidden) return;
    this.traces[0].angle = null;
    this.traces[0].perime = true;
    for (const t of this.traces) t.dessiner();
  }

  sommaire() {
    const t = totaux();
    const lignes = ATTRACTIONS.map((a, i) => {
      const s = stats(a.id);
      return `<li><button data-page="${i + 1}" style="--q:${QUARTIERS[a.quartier].couleur}"><i></i>
        <span><b>${a.nom}</b><span>${QUARTIERS[a.quartier].nom}, ${a.annee}</span></span>
        <em>${s.visiteurs ? `${nombre(s.visiteurs)}<br>visiteurs` : ''}</em></button></li>`;
    }).join('');
    return `<h2>Livre du parc</h2>
      <p class="type">Dix attractions, leurs chiffres, leur tracé et leurs blocs de sécurité.</p>
      <table>
        <tr><th>Visiteurs embarqués</th><td>${nombre(t.visiteurs)}</td></tr>
        <tr><th>Départs donnés</th><td>${nombre(t.departs)}</td></tr>
        <tr><th>Meilleure série sans arrêt</th><td>${nombre(t.meilleureSerie)}</td></tr>
        <tr><th>Imprévus résolus</th><td>${nombre(t.imprevus)}</td></tr>
        <tr><th>Tours faits en visiteur</th><td>${nombre(t.tours)}</td></tr>
      </table>
      <ul class="sommaire">${lignes}</ul>`;
  }

  fiche({ attraction: a, trace }) {
    const s = stats(a.id);
    const engins = a.vehicule === 'bateau' ? 'bateaux' : 'trains';
    const ligne = ([nom, valeur]) => `<tr><th>${nom}</th><td>${valeur}</td></tr>`;
    const technique = [
      ['Ouverture', a.reouverture ? `${a.annee}, reconstruite en ${a.reouverture}` : a.annee],
      ['Constructeur', a.constructeur],
      ['Propulsion', a.propulsion],
      ['Hauteur', nombre(a.hauteur, 'm')],
      ['Vitesse maximale', nombre(a.vitesse, 'km/h')],
      ['Longueur', nombre(a.longueur, 'm')],
      ['Durée du tour', a.duree ?? 'non publiée'],
      ['Inversions', a.inversions || 'aucune'],
      [`Nombre de ${engins}`, a.trains],
      [`Places par ${a.vehicule}`, a.placesParTrain],
      ['Capacité théorique', `${nombre(a.capaciteHeure)} par heure`],
      ['Blocs de sécurité', trace.blocs.length],
    ];
    const bilan = [
      ['Visiteurs embarqués', nombre(s.visiteurs)],
      ['Départs', nombre(s.departs)],
      ['Record de débit', s.record ? `${nombre(s.record)} par heure` : 'pas encore mesuré'],
      ['Série en cours sans arrêt', nombre(s.serie)],
      ['Meilleure série', nombre(s.meilleureSerie)],
      ['Arrêts d’urgence', nombre(s.urgences)],
      ['Départs forcés', nombre(s.securites)],
      ['Imprévus résolus', nombre(s.imprevus)],
      ['Tours faits en visiteur', nombre(s.tours)],
      ['Temps aux commandes', duree(s.secondes)],
    ];
    return `<p class="quartier">${QUARTIERS[a.quartier].nom}</p>
      <h2>${a.nom}</h2>
      <p class="type">${a.type}</p>
      <p>${a.resume}</p>
      <div class="colonnes"><div>
      <h3>Tracé et blocs</h3>
      <canvas class="trace" aria-label="Tracé"></canvas>
      <canvas class="coupe" aria-label="Profil en long"></canvas>
      <p class="legende-trace">Schéma reconstitué pour le jeu, blocs compris. Ce n’est pas un plan d’usine.</p>
      <ol class="blocs">${this.listerBlocs(trace)}</ol>
      <h3>Sécurité</h3>
      <ul class="notes">${[...a.securite, ...(a.trainsParc ? [a.trainsParc] : [])].map((n) => `<li>${n}</li>`).join('')}</ul>
      </div><div>
      <h3>Fiche technique</h3>
      <table>${technique.map(ligne).join('')}</table>
      <h3>Mes statistiques</h3>
      <table>${bilan.map(ligne).join('')}</table>
      <div class="actions"><button class="principal" data-piloter="${a.id}">Prendre le poste</button><button class="principal clair" data-visiter="${a.id}">Monter à bord</button></div>
      </div></div>`;
  }

  /** « 3 à 7 Village » : les blocs issus d'une même découpe tiennent sur une ligne. */
  listerBlocs(trace) {
    const groupes = [];
    for (const b of trace.blocs) {
      const nom = b.decoupe ? b.nom.replace(/ \d+$/, '') : b.nom;
      const g = groupes[groupes.length - 1];
      if (g && b.decoupe && g.nom === nom) g.fin = b.i + 1; else groupes.push({ nom, debut: b.i + 1, fin: b.i + 1 });
    }
    return groupes.map((g) => `<li><b>${g.debut === g.fin ? g.debut : `${g.debut}-${g.fin}`}</b> ${g.nom}</li>`).join('');
  }
}
