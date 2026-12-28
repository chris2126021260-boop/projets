// Météo par Open-Meteo : gratuit, sans clé ni compte.

const CIEL = [
  [[0], "ciel dégagé"], [[1, 2], "quelques nuages"], [[3], "ciel couvert"], [[45, 48], "brouillard"],
  [[51, 53, 55, 56, 57], "bruine"], [[61, 63, 65, 66, 67], "pluie"], [[71, 73, 75, 77], "neige"],
  [[80, 81, 82], "averses"], [[85, 86], "averses de neige"], [[95, 96, 99], "orages"],
];
export const direCiel = (code) => CIEL.find(([codes]) => codes.includes(code))?.[1] ?? "";

export async function chercherVille(nom) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nom)}&count=1&language=fr&format=json`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error("La recherche de ville ne répond pas.");
  const v = (await r.json()).results?.[0];
  return v ? { nom: v.name, lat: v.latitude, lon: v.longitude } : null;
}

const degres = (n) => { const d = Math.round(n); return `${d < 0 ? "moins " : ""}${Math.abs(d)} degré${Math.abs(d) > 1 ? "s" : ""}`; };

/** Une phrase à dire au téléphone, ou null : la météo ne doit jamais empêcher un appel. */
export async function direMeteo(ville, fuseau) {
  if (!ville) return null;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${ville.lat}&longitude=${ville.lon}`
      + "&current=temperature_2m,weather_code&daily=temperature_2m_max,precipitation_probability_max"
      + `&timezone=${encodeURIComponent(fuseau)}&forecast_days=1`;
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const { current, daily } = await r.json();
    const ciel = direCiel(current.weather_code);
    const pluie = daily.precipitation_probability_max?.[0];
    return `À ${ville.nom}, il fait ${degres(current.temperature_2m)}${ciel ? `, ${ciel}` : ""}, `
      + `avec ${degres(daily.temperature_2m_max[0])} au plus chaud`
      + `${pluie >= 30 ? ` et ${pluie} % de risque de pluie` : ""}.`;
  } catch { return null; }
}
