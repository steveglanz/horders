// Urn Warden golem shots (11 Dec 2026): the Kiln map room with 8 Kiln foes round the hero; the Urn Warden stands
// left of and below the hero. Re-uses docs/art/kiln-glaze/shots.cjs with MAP=1 FOES=1.
// Usage: npm run build && node docs/art/urn-golem/shots.cjs <dist> <outDir> <tag>   (env VW/VH/DSF/PARTY as there)
process.env.MAP = process.env.MAP || '1'; process.env.FOES = '1';
require('../kiln-glaze/shots.cjs');
