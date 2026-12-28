// Dates et heures dans le fuseau de l'utilisateur (l'hébergeur, lui, vit en temps universel).

export const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const formats = new Map();
function format(fuseau) {
  if (!formats.has(fuseau)) {
    formats.set(fuseau, new Intl.DateTimeFormat("en-CA", {
      timeZone: fuseau, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }));
  }
  return formats.get(fuseau);
}

/** Instant → { date: "2026-12-28", heure: "07:00", jour: 1 } dans le fuseau. */
export function local(instant, fuseau) {
  const p = Object.fromEntries(format(fuseau).formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, heure: `${p.hour}:${p.minute}`, jour: new Date(`${date}T12:00:00Z`).getUTCDay(), secondes: Number(p.second) };
}

/** Date + heure locales → instant. Tient compte des changements d'heure. */
export function instantDe(date, heure, fuseau) {
  const voulu = Date.parse(`${date}T${heure}:00Z`);
  let instant = voulu;
  for (let i = 0; i < 3; i++) {
    const l = local(instant, fuseau);
    const ecart = voulu - Date.parse(`${l.date}T${l.heure}:00Z`);
    if (ecart === 0) break;
    instant += ecart;
  }
  return instant;
}

export function ajouterJours(date, n) {
  return new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}

/** Prochain réveil strictement après `apres`, ou null. */
export function prochainReveil({ actif, heure, jours }, sauter, apres, fuseau) {
  if (!actif || !jours?.length) return null;
  const aujourdhui = local(apres, fuseau).date;
  for (let i = 0; i <= 14; i++) {
    const date = ajouterJours(aujourdhui, i);
    if (!jours.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) || date === sauter) continue;
    const instant = instantDe(date, heure, fuseau);
    if (instant > apres) return instant;
  }
  return null;
}

export function direHeure(heure) {
  const [h, m] = heure.split(":").map(Number);
  if (h === 0 && m === 0) return "minuit";
  if (h === 12 && m === 0) return "midi";
  return `${h} heure${h > 1 ? "s" : ""}${m ? ` ${m}` : ""}`;
}

export function direDate(date) {
  const [, mois, jour] = date.split("-").map(Number);
  return `${JOURS[new Date(`${date}T12:00:00Z`).getUTCDay()]} ${jour === 1 ? "premier" : jour} ${MOIS[mois - 1]}`;
}
