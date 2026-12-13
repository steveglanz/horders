import type Phaser from 'phaser';

/** How many textures per sprite batch warmPhaserShaders builds programs for (the 2D floor bridge was seen using 1-3). */
const TEX_COUNTS = 4;

/**
 * Phaser 4 builds a sprite batch's shader for the number of textures that batch holds, and its flat (shape) shader
 * the first time a shape is drawn. In the 3D look the 2D floor bridge first drew a 2- and a 3-texture batch and its
 * first shape 15-20 s into a run, each a program link mid-run (13 Dec, the steady-frame check). This builds them up
 * front, behind the loading screen, with the batch node's own calls (it sets the texture count the same way before
 * every draw, so the setting left behind changes nothing).
 */
export function warmPhaserShaders(game: Phaser.Game): void {
  const r = game.renderer as unknown as { renderNodes?: { getNode(name: string): unknown } };
  const nodes = r?.renderNodes;
  if (!nodes) return;
  type PM = { getCurrentProgramSuite(): unknown };
  try {
    const quad = nodes.getNode('BatchHandlerQuad') as { programManager?: PM; finalizeTextureCount?(n: number): void; maxTexturesPerBatch?: number } | undefined;
    if (quad?.programManager && quad.finalizeTextureCount) {
      const top = Math.min(TEX_COUNTS, quad.maxTexturesPerBatch ?? 1);
      for (let n = 1; n <= top; n++) { quad.finalizeTextureCount(n); quad.programManager.getCurrentProgramSuite(); }
    }
    const flat = nodes.getNode('BatchHandlerTriFlat') as { programManager?: PM } | undefined;
    flat?.programManager?.getCurrentProgramSuite();
  } catch (err) {
    // Only a warm-up: if Phaser's insides change, the run still draws (and builds them when first needed).
    console.warn('shader warm-up skipped', err);
  }
}
