// Loaded by Vitest as a setup file of the unit project when SCHEMA_FORM_SITE_PROBE=count
// (vite.config.ts); SCHEMA_FORM_SITE_PROBE_LOG names the file that receives one JSON line per test
// file with the counts of every listed site that file evaluated. SCHEMA_FORM_SITE_PROBE_FORCE names
// the sites forced to answer "use the kept result" (see readSiteProbeState.ts).
import { appendFileSync } from 'node:fs';

import { afterAll, expect } from 'vitest';

import { answerKeepSite } from './answerKeepSite';
import { answerVerifySite } from './answerVerifySite';
import { countKeptSolve } from './countKeptSolve';
import { readSiteProbeState } from './readSiteProbeState';
import { SITE_PROBE_KEY } from './siteProbeKey';

const MODE = process.env.SCHEMA_FORM_SITE_PROBE;
const LOG = process.env.SCHEMA_FORM_SITE_PROBE_LOG;
if (MODE !== 'count') throw new Error(`SCHEMA_FORM_SITE_PROBE must be "count", not ${String(MODE)}`);
if (!LOG) throw new Error('SCHEMA_FORM_SITE_PROBE_LOG must name the log file');

const testPath = expect.getState().testPath ?? '';
const state = readSiteProbeState(true);
Reflect.set(globalThis, Symbol.for(SITE_PROBE_KEY), {
  verify: answerVerifySite,
  keep: answerKeepSite,
  solve: <Arguments extends unknown[], Result>(solve: (...args: Arguments) => Result, args: Arguments) =>
    countKeptSolve(solve)(...args),
});

afterAll(() => {
  appendFileSync(LOG, `${JSON.stringify({
    test: testPath,
    solves: state.solves,
    forced: state.forced === 'all' ? 'all' : [...state.forced],
    sites: Object.fromEntries(state.sites),
  })}\n`);
});
