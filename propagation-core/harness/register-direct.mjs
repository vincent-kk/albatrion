// Payment 1, check C5: the product's entries replaced by the contract path directly (no router), for timing; the
// driver asserts a hooked arm through this marker.
import { register } from 'node:module';
globalThis.__p5counters = { direct: true };
register('./hook-direct.mjs', import.meta.url);
