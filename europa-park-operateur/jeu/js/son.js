// Tous les sons sont fabriqués à la volée : aucun fichier audio, aucun enregistrement du parc.
import { reglages } from './sauvegarde.js';

let ctx = null;
let sortie = null;
let bruit = null; // deux secondes de bruit blanc, réutilisées partout
let sirene = null;
let prochainClic = 0;

/** À appeler sur un geste : les navigateurs n'autorisent le son qu'après un contact. */
export function reveiller() {
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    sortie = ctx.createGain();
    sortie.gain.value = reglages.muet ? 0 : 0.7;
    const limiteur = ctx.createDynamicsCompressor();
    sortie.connect(limiteur).connect(ctx.destination);
    bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function endormir() { ctx?.suspend(); }

export function couper(muet) {
  reglages.muet = muet;
  if (sortie) sortie.gain.setTargetAtTime(muet ? 0 : 0.7, ctx.currentTime, 0.02);
}

const pret = () => ctx && ctx.state === 'running' && !reglages.muet;

function note(freq, debut, duree, volume, type = 'square', finFreq = freq) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, debut);
  if (finFreq !== freq) o.frequency.exponentialRampToValueAtTime(finFreq, debut + duree);
  g.gain.setValueAtTime(0, debut);
  g.gain.linearRampToValueAtTime(volume, debut + 0.006);
  g.gain.setValueAtTime(volume, debut + duree * 0.7);
  g.gain.linearRampToValueAtTime(0, debut + duree);
  o.connect(g).connect(sortie);
  o.start(debut);
  o.stop(debut + duree + 0.02);
}

function souffle({ debut = ctx.currentTime, duree, volume, filtre = 'bandpass', f0, f1 = f0, q = 1, attaque = 0.01 }) {
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = bruit;
  s.loop = true;
  f.type = filtre;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, debut);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, debut + duree);
  g.gain.setValueAtTime(0, debut);
  g.gain.linearRampToValueAtTime(volume, debut + attaque);
  g.gain.exponentialRampToValueAtTime(0.0008, debut + duree);
  s.connect(f).connect(g).connect(sortie);
  s.start(debut, Math.random());
  s.stop(debut + duree + 0.05);
}

/** Sons ponctuels. */
export const jouer = {
  touche() { if (pret()) note(1250, ctx.currentTime, 0.05, 0.07); },
  refus() { if (pret()) { note(196, ctx.currentTime, 0.13, 0.12); note(165, ctx.currentTime + 0.16, 0.2, 0.12); } },
  confirme() { if (pret()) { note(1050, ctx.currentTime, 0.07, 0.07); note(1570, ctx.currentTime + 0.09, 0.1, 0.07); } },
  depart() { if (pret()) for (let i = 0; i < 3; i++) note(880, ctx.currentTime + i * 0.17, 0.1, 0.09); },
  /** Sifflement pneumatique : l'air s'échappe des vérins quand les harnais s'ouvrent. */
  harnais(verrouilles) {
    if (!pret()) return;
    const t = ctx.currentTime;
    if (verrouilles) {
      for (let i = 0; i < 7; i++) souffle({ debut: t + i * 0.1 + Math.random() * 0.05, duree: 0.05, volume: 0.22, f0: 2600, q: 3 });
      souffle({ debut: t + 0.75, duree: 0.35, volume: 0.1, filtre: 'highpass', f0: 3200 });
    } else {
      souffle({ duree: 1.1, volume: 0.26, filtre: 'highpass', f0: 4200, f1: 1800 });
      souffle({ duree: 0.09, volume: 0.3, f0: 380, q: 2 });
    }
  },
  barrieres() {
    if (!pret()) return;
    const t = ctx.currentTime;
    souffle({ duree: 0.45, volume: 0.09, filtre: 'highpass', f0: 2600 });
    souffle({ debut: t + 0.4, duree: 0.12, volume: 0.3, f0: 240, q: 2 });
  },
  /** Lancement magnétique : un sifflement électrique qui monte, puis le souffle du train. */
  lancement() {
    if (!pret()) return;
    const t = ctx.currentTime;
    note(95, t, 2.4, 0.13, 'sawtooth', 1150);
    note(190, t, 2.4, 0.05, 'square', 2300);
    souffle({ duree: 2.8, volume: 0.32, f0: 260, f1: 2200, q: 0.7, attaque: 1.3 });
  },
  frein() { if (pret()) souffle({ duree: 0.9, volume: 0.13, filtre: 'highpass', f0: 5200, f1: 2600 }); },
  plongeon() { if (pret()) souffle({ duree: 1.9, volume: 0.36, filtre: 'lowpass', f0: 3000, f1: 320, attaque: 0.05 }); },
  plateau() { if (pret()) { note(70, ctx.currentTime, 3.5, 0.1, 'triangle', 82); souffle({ duree: 0.1, volume: 0.25, f0: 300, q: 2 }); } },
  descente() { if (pret()) souffle({ duree: 2.6, volume: 0.17, f0: 500, f1: 240, q: 0.8, attaque: 0.7 }); },
  essai() { if (pret()) for (let i = 0; i < 6; i++) note(620 + i * 90, ctx.currentTime + i * 0.2, 0.05, 0.05); },
};

/** Sons continus, ajustés à chaque image : cliquetis du lift et sirène d'arrêt. */
export function ambiance({ lift = 0, alarme = false } = {}) {
  if (!ctx) return;
  if (alarme && !sirene && pret()) {
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const amp = ctx.createGain();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = 660;
    lfo.type = 'square';
    lfo.frequency.value = 1.6;
    amp.gain.value = 150;
    g.gain.value = 0.05;
    lfo.connect(amp).connect(o.frequency);
    o.connect(g).connect(sortie);
    o.start(); lfo.start();
    sirene = { o, lfo, g };
  } else if (!alarme && sirene) {
    sirene.o.stop(); sirene.lfo.stop();
    sirene = null;
  }
  if (!lift || !pret()) { prochainClic = 0; return; }
  // Le cliquet antirecul retombe à chaque dent : la cadence suit la vitesse de la chaîne.
  const t = ctx.currentTime;
  if (prochainClic < t) prochainClic = t;
  while (prochainClic < t + 0.12) {
    souffle({ debut: prochainClic, duree: 0.035, volume: 0.13, f0: 1700, q: 5, attaque: 0.002 });
    souffle({ debut: prochainClic + 0.012, duree: 0.05, volume: 0.1, f0: 480, q: 4, attaque: 0.002 });
    prochainClic += 0.52 / lift;
  }
}
