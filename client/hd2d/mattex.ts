import type * as THREE from 'three';

/**
 * Every texture a material holds in one of its own slots (map, alphaMap, emissiveMap...), whichever slots it has.
 * The renderer's destroy() frees them all: it used to name the slots it knew (map and emissiveMap), so the floor
 * cut-out, the first alphaMap (halls3d.ts floorCut), stayed in the shared renderer after every delve (batch 19 step 1b).
 * A texture that lives only in a uniform (onBeforeCompile) isn't here: free it by hand, or make it once for the page.
 */
export function materialTextures(mat: THREE.Material): THREE.Texture[] {
  return Object.values(mat).filter((v): v is THREE.Texture => !!(v as THREE.Texture | null)?.isTexture);
}
