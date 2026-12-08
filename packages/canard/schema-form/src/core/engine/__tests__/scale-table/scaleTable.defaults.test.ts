import { runInNewContext } from 'node:vm';
import { beforeAll, expect, it } from 'vitest';

import { buildDefaultWorkEngine } from './fixtures/counts/buildDefaultWorkEngine';
import { createDefaultWork, defaultMeasurement } from './fixtures/counts/defaultWork';
import { instrumentSlotCopies } from './fixtures/counts/instrumentSlotCopies';
import { measureDefaultScenario } from './fixtures/counts/measureDefaultScenario';
import { observeSlotCopy } from './fixtures/counts/observeSlotCopy';
import { defaultScenarios } from './fixtures/scenarios/defaultScenarios';
import { scaleWidths } from './fixtures/scaleWidths';

/** The same width sweep as the existing work table. */
const sizes =
  process.env.SCHEMA_FORM_TEST_PROFILE === 'pr'
    ? [64, 256]
    : scaleWidths;

/** V8 can interrupt an oversized synchronous cell even while the event loop is busy. */
const cellTimeout = 120_000;

let createMeasure: () => typeof measureDefaultScenario;

beforeAll(async () => {
  createMeasure = await buildDefaultWorkEngine();
}, 30_000);

it('calibrates the default visits on a flat form', () => {
  const result = createMeasure()('flat', 3);
  expect(result?.output).toEqual({ v0: 1, v1: 1, v2: 1 });
  expect(result?.counts).toMatchObject({
    solves: 4,
    candidateInspections: 6,
    latentCandidateInspections: 6,
    waitVertices: 5,
    waitIncidences: 5,
    waitPrefixProbes: 10,
    comparatorCalls: 3,
    dependencyAddressVisits: 6,
    dependencyWaitingVisits: 6,
    defaultPairExaminations: 18,
    waitingEquationChecks: 0,
    protectionScopesExamined: 3,
    priorAnchorsCopied: 6,
    priorDefaultKeysCopied: 3,
    loadTypeEntries: 12,
    instancePathEntries: 12,
    slotEntriesCloned: 0,
  });
});

it('counts a slot clone at publication without replacing its map', () => {
  const source = `class CheckpointSlots {
    finish() {
      const clone = new Map([['one', 1], ['two', 2]]);
      return clone;
    }
  }`;
  const evaluate = new Function(
    'observeSlotCopy',
    `${instrumentSlotCopies(source)}\nreturn new CheckpointSlots().finish();`,
  );
  const counts = createDefaultWork();
  let observed: Map<string, number> | undefined;
  defaultMeasurement.current = counts;
  try {
    const result = evaluate((clone: Map<string, number>) => {
      observed = clone;
      return observeSlotCopy(clone);
    });
    expect(result).toBe(observed);
    expect(result).toStrictEqual(new Map([['one', 1], ['two', 2]]));
    expect(counts.slotEntriesCloned).toBe(2);
  } finally {
    defaultMeasurement.current = undefined;
  }
});

it('preserves the outputs and error reports of the uninstrumented engine', () => {
  const measure = createMeasure();
  for (const scenario of defaultScenarios) {
    const plain = measureDefaultScenario(scenario, 4);
    const observed = measure(scenario, 4);
    expect(observed?.output, scenario).toEqual(plain?.output);
    expect(observed?.output, scenario).toEqual(observed?.expected);
    expect(observed?.errors, scenario).toEqual([]);
    expect(plain?.errors, scenario).toEqual([]);
  }
  const suppressed = measure('automatic-off', 4);
  expect(suppressed?.counts.solves).toBe(1);
  expect(suppressed?.counts.candidateInspections).toBe(20);
  expect(suppressed?.counts.dependencyAddressVisits).toBe(12);
});

for (const scenario of defaultScenarios) {
  it(
    `measures ${scenario} across the scale widths`,
    () => {
      for (const size of sizes) {
        const start = performance.now();
        const measure = createMeasure();
        const run = () => measure(scenario, size);
        try {
          const cell: ReturnType<typeof run> = runInNewContext(
            'run()',
            { run },
            { timeout: cellTimeout },
          );
          if (cell) {
            expect(cell.errors, `${scenario} at ${size}`).toEqual([]);
            expect(cell.output, `${scenario} at ${size}`).toEqual(
              cell.expected,
            );
            expect(cell.counts.solves).toBeGreaterThan(0);
          }
          console.info(
            'DEFAULT_SCALE',
            JSON.stringify({
              scenario,
              size,
              elapsedMs: Math.round(performance.now() - start),
              ...(cell ? { counts: cell.counts } : { cap: 'depth' }),
            }),
          );
        } catch (error) {
          if (
            typeof error !== 'object' ||
            error === null ||
            !('code' in error) ||
            error.code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT'
          )
            throw error;
          console.info(
            'DEFAULT_SCALE',
            JSON.stringify({ scenario, size, cap: 'time' }),
          );
        }
      }
    },
    sizes.length * cellTimeout + 30_000,
  );
}
