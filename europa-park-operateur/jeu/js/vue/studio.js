// Prête la vue 3D à la cabine et à la visite. Le module 3D, plus lourd, n'est chargé qu'au premier besoin.
let rendu = null;
let echec = false;

/** Renvoie le moteur 3D avec le monde de cette attraction, ou null si le téléphone ne sait pas faire. */
export async function ouvrirStudio(entree, terrain) {
  if (echec) return null;
  try {
    if (!rendu) {
      const { Rendu } = await import('./trois/rendu.js');
      rendu = new Rendu();
    }
    rendu.charger(entree, terrain);
    return rendu;
  } catch (e) {
    console.warn('3D indisponible', e);
    echec = true;
    rendu = null;
    return null;
  }
}

export const prises = () => import('./trois/prises.js');

/** Laisse le navigateur afficher la page avant un long calcul. */
export const respirer = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
