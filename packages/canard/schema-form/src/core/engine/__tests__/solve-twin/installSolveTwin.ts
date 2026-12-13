// Loaded by Vitest as a setup file of the unit project when SCHEMA_FORM_SOLVE_TWIN=observe
// (vite.config.ts); SCHEMA_FORM_SOLVE_TWIN_LOG names the file that receives one JSON line per
// difference and one stats line per test file. With the variable unset this file is not loaded.
// Its log is the judgment; the pass or fail of the tests it rides on is not, because a cold Solve
// repeats the authored calls and store reads that some tests count.
import { appendFileSync, readFileSync } from 'node:fs';

import { afterAll, expect, vi } from 'vitest';

import type { SolveInput, SolveResult } from '../../settle/types/solve';
import { compareSolveObservations } from './compareSolveObservations';
import { OUTSIDE_INPUT_SCENES } from './outsideInputScenes';
import { type ObservedFact, readSolveObservation } from './readSolveObservation';
import { showObservedValue } from './showObservedValue';
import { SOLVE_TWIN_QUERY } from './solveTwinGraph';

type CalculateSolution = typeof import('../../settle/solve/utils/graph/calculateSolution').calculateSolution;

const MODE = process.env.SCHEMA_FORM_SOLVE_TWIN;
const LOG = process.env.SCHEMA_FORM_SOLVE_TWIN_LOG;
if (MODE !== 'observe') throw new Error(`SCHEMA_FORM_SOLVE_TWIN must be "observe", not ${String(MODE)}`);
if (!LOG) throw new Error('SCHEMA_FORM_SOLVE_TWIN_LOG must name the log file');

// Resolved by Vite relative to this file; the query sends the whole Solve into the twin graph.
const TWIN_ENTRY = `../../settle/solve/utils/graph/calculateSolution.ts?${SOLVE_TWIN_QUERY}`;
const twin: Partial<typeof import('../../settle/solve/utils/graph/calculateSolution')> =
  await import(/* @vite-ignore */ TWIN_ENTRY);
const solveCold: CalculateSolution | undefined = twin.calculateSolution;
if (typeof solveCold !== 'function')
  throw new Error(`The twin graph has no calculateSolution at ${TWIN_ENTRY}`);

const testPath = expect.getState().testPath ?? '';
const outsideInput = OUTSIDE_INPUT_SCENES.find(({ file }) => testPath.endsWith(`/${file}`));
if (outsideInput && !readFileSync(testPath, 'utf8').split('\n')[outsideInput.line - 1]?.includes(outsideInput.text))
  throw new Error(`${outsideInput.file}:${outsideInput.line} no longer reads "${outsideInput.text}"`);

const stats = { solves: 0, withBindings: 0, differing: 0, records: 0, impure: 0, outsideInput: 0, candidate: 0, probeErrors: 0 };
let currentTest: string | undefined;
let solveInTest = 0;

const write = (record: object) => appendFileSync(LOG, `${JSON.stringify(record)}\n`);

/** The test file, the test and the Solve's ordinal and kind in that test. */
const readLabel = (input: SolveInput) => {
  const { currentTestName } = expect.getState();
  if (currentTestName !== currentTest) {
    currentTest = currentTestName;
    solveInTest = 0;
  }
  const kind = input.load
    ? 'load'
    : input.provenance.length
      ? `write ${input.provenance.map(({ path }) => `/${path.join('/')}`).join(' ')}`
      : 'solve';
  const bindings = input.canonicalBindings ? 'kept' : 'unbound';
  return { test: testPath, operation: `${currentTestName ?? '(outside a test)'} > solve ${++solveInTest} (${kind}, ${bindings})` };
};

/** Observe the cold Solve of an input; a throw is observed as the one fact `throws`. */
const observeCold = (input: SolveInput, reverseIndependent: boolean): Map<string, ObservedFact> => {
  try {
    return readSolveObservation(solveCold({ ...input, canonicalBindings: undefined }, reverseIndependent));
  } catch (error) {
    return new Map([['\u0000throws', { pointer: '', fact: 'throws', value: String(error).slice(0, 600) }]]);
  }
};

/**
 * Solve the same input again with nothing kept, in the twin module graph, and log each difference.
 * A difference is classed `impure` when a second cold Solve of the input differs from the first
 * (an authored function is not a function of its arguments), `outside-input` in a test listed in
 * OUTSIDE_INPUT_SCENES, and `candidate` otherwise. Every failure of the probe itself becomes a log
 * line; nothing is thrown into the test.
 * @param input - The input the engine passed to its Solve entry
 * @param reverseIndependent - The entry's order argument, passed on unchanged
 * @param kept - What the engine's Solve returned
 */
const compareWithCold = (input: SolveInput, reverseIndependent: boolean, kept: SolveResult) => {
  let label: { test?: string; operation: string } = { test: testPath, operation: '(unlabelled)' };
  try {
    label = readLabel(input);
    stats.solves++;
    if (input.canonicalBindings) stats.withBindings++;
    const cold = observeCold(input, reverseIndependent);
    const differences = compareSolveObservations(readSolveObservation(kept), cold);
    if (!differences.length) return;
    const isImpure = compareSolveObservations(cold, observeCold(input, reverseIndependent)).length > 0;
    const kind = isImpure ? 'impure' : outsideInput ? 'outside-input' : 'candidate';
    stats.differing++;
    stats[isImpure ? 'impure' : outsideInput ? 'outsideInput' : 'candidate']++;
    for (const { pointer, fact, kept: left, cold: right } of differences) {
      stats.records++;
      write({ kind: 'difference', class: kind, ...label, pointer, fact, kept: showObservedValue(left), cold: showObservedValue(right) });
    }
  } catch (error) {
    stats.probeErrors++;
    write({ kind: 'probe-error', ...label, message: String(error instanceof Error ? error.stack : error).slice(0, 1200) });
  }
};

vi.doMock('../../settle/solve/utils/graph/calculateSolution', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/graph/calculateSolution')>();
  if (typeof actual.calculateSolution !== 'function')
    throw new Error('calculateSolution is no longer exported where the Solve twin instruments it');
  const calculateSolution: CalculateSolution = (input, reverseIndependent) => {
    const kept = actual.calculateSolution(input, reverseIndependent);
    compareWithCold(input, reverseIndependent, kept);
    return kept;
  };
  return { ...actual, calculateSolution };
});

afterAll(() => {
  write({ kind: 'stats', test: testPath, ...stats });
});
