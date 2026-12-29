// Le décor propre à chaque attraction : un fichier par attraction, dans « decors/ ».
// Les bâtiments ont leur contour réel ; les façades, les couleurs et les scènes sont refaites d'après photos et vidéos.
//
//  sol          altitude du sol, retirée de toutes les hauteurs
//  ambiante     lumière minimale à l'intérieur
//  canal, eau   aspect des canaux ; embruns : clarté des éclaboussures
//  vue          caméra « circuit » placée à l'intérieur : { de, vers }
//  ferme        bâtiment sans fenêtre : le parc n'est pas dessiné quand on est au fond
//  preparer     déclare salles, tunnels et lampes (la lumière de la voie en dépend)
//  batir        pose les volumes ; tous passent par le contrôle du passage des trains
import { outiller } from './blocs-decor.js';
import voltron from './decors/voltron.js';
import silverStar from './decors/silver-star.js';
import eurosat from './decors/eurosat.js';
import blueFire from './decors/blue-fire.js';
import wodan from './decors/wodan.js';
import arthur from './decors/arthur.js';
import euroMir from './decors/euro-mir.js';
import poseidon from './decors/poseidon.js';
import atlantica from './decors/atlantica.js';
import batavia from './decors/batavia.js';

const DECORS = {
  voltron, 'silver-star': silverStar, eurosat, 'blue-fire': blueFire, wodan,
  arthur, 'euro-mir': euroMir, poseidon, atlantica, batavia,
};

export function decorDe(att) {
  const d = DECORS[att.id];
  return {
    ...d,
    preparer(ctx) { outiller(ctx); d.preparer?.(ctx); },
    interieur: d.preparer ? (x, y, z, s, ctx) => ctx.dedans(x, y, z, s) : null,
    interdit: d.interdit && ((...a) => d.interdit(...a)), sansPoteau: d.sansPoteau && ((...a) => d.sansPoteau(...a)),
    batir(ctx) { d.batir(ctx); ctx.peint.cuire(ctx.lampes, d.ambiante ?? '#1a1c20'); },
  };
}
