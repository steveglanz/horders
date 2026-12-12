// Runs before every test file (vite.config.ts test.setupFiles).
//
// Why: vitest's worker talks to the main process over a message channel, and each call
// (onTaskUpdate, sent every ~100 ms) times out after 60 s (birpc DEFAULT_TIMEOUT, not
// configurable in vitest 3.2). Vitest runs the tests of one file back to back with only
// microtask awaits between them, so a file of slow synchronous sim tests (halls.test.ts:
// ~100 s on CI) never lets the worker read the reply. The 60 s timer then fires first and
// the run fails with `[vitest-worker]: Timeout calling "onTaskUpdate"` even though every
// test passed (CI, 11 Dec 2026). Reproduced locally: three 25 s synchronous tests in one file.
//
// Fix: give the event loop one real turn before each test so pending replies are read.
// The timers are captured at load, before any test can install fake timers.
import { beforeEach } from 'vitest';

const realSetTimeout = globalThis.setTimeout;
const realSetImmediate = globalThis.setImmediate;

beforeEach(async () => {
  await new Promise<void>((resolve) => realSetTimeout(resolve, 0));
  await new Promise<void>((resolve) => realSetImmediate(resolve));
});
