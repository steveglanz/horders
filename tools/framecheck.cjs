// Shared pass/fail check for the pixel frame contact sheets (tools/heroframes.cjs, tools/foeframes.cjs), run with
// CHECK=1 in CI (batch 12 step 4, roadmap G4). For every set in `sets` (key -> { name -> frame }) it draws each frame
// (they are lazy) and fails on:
//   - a frame that throws while drawing, or has no canvas;
//   - a frame whose canvas is not the frame's own w x h, or whose glow mask (e) is not the same size;
//   - a blank frame (no pixel with alpha) or a filled box (98%+ of its pixels opaque: a background drawn by mistake);
//   - a missing required frame name (`need`, for heroes: what the 3D view's animations ask for).
// It never judges how a frame looks; that stays the contact sheet and a person.
// Returns { sets, frames, fails: [text] } from the page.
async function checkFrames(page, getSets, need = []) {
  return page.evaluate(({ getSets, need }) => {
    const sets = (0, eval)(getSets)();
    const fails = [];
    let frames = 0;
    for (const [k, set] of Object.entries(sets)) {
      for (const n of need) if (!(n in set)) fails.push(`${k}: no '${n}' frame`);
      for (const name of Object.keys(set)) {
        let f;
        try { f = set[name]; } catch (e) { fails.push(`${k}.${name}: throws while drawing: ${e.message}`); continue; }
        frames++;
        const m = f && f.m;
        if (!m || !m.getContext) { fails.push(`${k}.${name}: no canvas`); continue; }
        if (m.width !== f.w || m.height !== f.h) fails.push(`${k}.${name}: canvas ${m.width}x${m.height}, frame says ${f.w}x${f.h}`);
        if (f.e && (f.e.width !== m.width || f.e.height !== m.height)) fails.push(`${k}.${name}: glow mask ${f.e.width}x${f.e.height}, frame ${m.width}x${m.height}`);
        if (!m.width || !m.height) { fails.push(`${k}.${name}: empty canvas`); continue; }
        const d = m.getContext('2d').getImageData(0, 0, m.width, m.height).data;
        let solid = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) solid++;
        const share = solid / (m.width * m.height);
        if (solid === 0) fails.push(`${k}.${name}: blank (no visible pixel)`);
        else if (share >= 0.98) fails.push(`${k}.${name}: ${Math.round(share * 100)}% opaque (a filled box?)`);
      }
    }
    return { sets: Object.keys(sets).length, frames, fails };
  }, { getSets: String(getSets), need });
}

function report(tag, r) {
  console.log(`${tag}: ${r.sets} sets, ${r.frames} frames checked`);
  for (const f of r.fails) console.log(`FAIL ${f}`);
  console.log(r.fails.length ? `${tag}: ${r.fails.length} FAILED` : `${tag}: ALL PASS`);
  if (r.fails.length || !r.frames) process.exitCode = 1;
}

module.exports = { checkFrames, report };
