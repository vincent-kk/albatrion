import { expect, it } from 'vitest';

// The count fixtures register their module mocks; they load before the surface so it binds the probed modules.
import './fixtures/counts/countCommitWork';
import './fixtures/counts/countDeliveryWork';
import './fixtures/counts/countGraphWork';
import './fixtures/counts/countIdentityWork';
import './fixtures/counts/countProjectionWork';
import './fixtures/counts/countPublicationWork';
import './fixtures/counts/countScheduleWork';
import './fixtures/counts/countSolverWork';
import { type IdentityTermCounts, createIdentityTermCounts, identityTerms } from './fixtures/counts/identityTerms';
import { measureScenario } from './fixtures/measureScenario';
import { scenarios } from './fixtures/scenarios/scenarios';
import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';

import { ValidationMode } from '../../types/state';

/**
 * Measured operations that still re-project a checkpoint branch for its rank (rule I2 at readCheckpointBranch.ts):
 * each is asserted to re-project while it is listed; rule I2 emptied the list.
 */
const knownRed: string[] = [];

/**
 * Measure the identity terms of one scale-table scenario.
 * @param name - Scale-table scenario
 * @param size - Its width
 * @returns The counts of the measured operation, or the cap when it ran out of time.
 */
function measureIdentityTerms(name: keyof typeof scenarios, size: number): IdentityTermCounts | 'over the time cap' {
  const terms = createIdentityTermCounts();
  identityTerms.current = terms;
  try {
    return measureScenario(scenarios[name](size)) === 'over the time cap' ? 'over the time cap' : terms;
  } finally {
    identityTerms.current = undefined;
  }
}

/**
 * Audit scene 2a's shape (borrowAuditReplayScenes.ts) with `length` list items: an unallocated dormant multi-type
 * field beside a list, a sibling write, a root reset, an item write, a root write adding an item, then the measured
 * root reset.
 * @param length - Items in the list beside the field
 * @returns The counts of the last operation
 */
function measureAudit2a(length: number): IdentityTermCounts {
  const items = Array.from({ length }, (_, a) => ({ a }));
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        holder: { type: 'object', properties: { on: { type: 'boolean' }, x: { type: ['string', 'number'], controls: { active: false } } } },
        rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } },
        sibling: { type: 'number' },
      },
    },
    defaultValue: { holder: { on: false, x: 7 }, rows: items, sibling: 0 },
    validationMode: ValidationMode.None,
  });
  mountFieldNode(root, undefined, undefined, { deferValidation: false });
  root.find('/sibling')?.setValue(1);
  root.resetSubtree();
  root.find('/rows/1/a')?.setValue(10);
  root.setValue({ holder: { on: false, x: 'seven' }, rows: [...items, { a: length }], sibling: 2 });
  const terms = createIdentityTermCounts();
  identityTerms.current = terms;
  identityTerms.isMeasuringDirectly = true;
  try {
    root.resetSubtree();
  } finally {
    identityTerms.current = undefined;
    identityTerms.isMeasuringDirectly = false;
  }
  return terms;
}

/**
 * Native inputs stored, native row rewrites and native publication records per scenario and width, measured before
 * rule I2. CheckpointRow.bindNativeInputs and readNativePublicationInputs keep their reference test (they record the
 * object the projection produced), so these stay exactly as measured; a scenario over the time cap is not listed.
 */
const nativeInputCounts = new Map<string, Map<number, readonly number[]>>([
  ['leaf-write', new Map([[64, [0, 0, 2]], [256, [0, 0, 2]], [1024, [0, 0, 2]], [4096, [0, 0, 2]]])],
  ['loop-discovery', new Map([[64, [0, 0, 4]], [256, [0, 0, 4]], [1024, [0, 0, 4]], [4096, [0, 0, 4]]])],
  ['object-write', new Map([[64, [65, 0, 66]], [256, [257, 0, 258]], [1024, [1025, 0, 1026]], [4096, [4097, 0, 4098]]])],
  ['load', new Map([[64, [0, 0, 0]], [256, [0, 0, 0]], [1024, [0, 0, 0]], [4096, [0, 0, 0]]])],
  ['load-defaults', new Map([[64, [1953, 1953, 2080]], [256, [32385, 32385, 32896]], [1024, [522753, 522753, 524800]]])],
  ['array-front-insert', new Map([[64, [0, 0, 17]], [256, [0, 0, 17]], [1024, [0, 0, 17]], [4096, [0, 0, 17]]])],
  ['context-change', new Map([[64, [0, 0, 0]], [256, [0, 0, 0]], [1024, [0, 0, 0]], [4096, [0, 0, 0]]])],
  ['subtree-reset', new Map([[64, [0, 0, 0]], [256, [0, 0, 0]], [1024, [0, 0, 0]], [4096, [0, 0, 0]]])],
  ['batch-write', new Map([[64, [0, 0, 64]], [256, [0, 0, 256]], [1024, [0, 0, 1024]]])],
  ['commit', new Map([[64, [0, 0, 1]], [256, [0, 0, 1]], [1024, [0, 0, 1]], [4096, [0, 0, 1]]])],
  ['delivery', new Map([[64, [0, 0, 1]], [256, [0, 0, 1]], [1024, [0, 0, 1]], [4096, [0, 0, 1]]])],
]);

/** Borrowed reading rebuilds and compound page misses per scenario and width, measured at 7bae5ceea. */
const borrowedCounts = new Map<string, Map<number, readonly number[]>>([
  ['leaf-write', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['loop-discovery', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['object-write', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['load', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['load-defaults', new Map([[64, [2016, 0]], [256, [32640, 0]], [1024, [523776, 0]]])],
  ['array-front-insert', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['context-change', new Map([[64, [1, 0]], [256, [1, 0]], [1024, [1, 0]], [4096, [1, 0]]])],
  ['subtree-reset', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['batch-write', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]]])],
  ['commit', new Map([[64, [0, 0]], [256, [0, 0]], [1024, [0, 0]], [4096, [0, 0]]])],
  ['delivery', new Map([[64, [16, 0]], [256, [16, 0]], [1024, [16, 0]], [4096, [16, 0]]])],
]);

/** The (scenario, width) cells over measureScenario's time cap: their assertions cannot run. */
const cappedCells = new Set<string>();

/** Elements rule I2's fallback compares at the four widths on leaf-write and commit, the same at every width. */
const elementsComparedByScenario: Partial<Record<keyof typeof scenarios, number[]>> = {};

it.each([[64], [256], [1_024], [4_096]])('re-projects no checkpoint branch and keeps native input work at %i', (size) => {
  for (const name of Object.keys(scenarios) as (keyof typeof scenarios)[]) {
    const terms = measureIdentityTerms(name, size);
    if (terms === 'over the time cap') {
      cappedCells.add(`${name} at ${size}`);
      continue;
    }
    expect(terms.checkpointBranchReprojections, `${name} at ${size}: reprojections`).toBe(0);
    expect([terms.nativeInputsStored, terms.nativeRowRewrites, terms.nativePublicationRecords],
      `${name} at ${size}: native inputs stored, row rewrites, publication records`).toStrictEqual(nativeInputCounts.get(name)?.get(size));
    expect([terms.borrowedFactRebuilds, terms.compoundPageMisses],
      `${name} at ${size}: borrowed rebuilds, compound page misses`).toStrictEqual(borrowedCounts.get(name)?.get(size));
    if (name === 'subtree-reset' || name === 'load')
      expect(terms.containerElementsCompared, `${name} at ${size}: elements compared, at most 3 per field`).toBeLessThanOrEqual(3 * size);
    if (name === 'leaf-write' || name === 'commit') (elementsComparedByScenario[name] ??= []).push(terms.containerElementsCompared);
  }
}, 470_000);

// Runs after the four widths: a cell newly over the time cap fails here instead of dropping its assertions.
it('skips exactly the cells over the time cap', () => {
  expect([...cappedCells].sort()).toStrictEqual(['batch-write at 4096', 'load-defaults at 4096']);
});

// Runs after the four widths: the fallback's work on leaf-write and commit does not grow with the form.
it('compares the same container elements at every width on leaf-write and commit', () => {
  for (const name of ['leaf-write', 'commit'] as const) {
    const counts = elementsComparedByScenario[name] ?? [];
    expect(counts, name).toHaveLength(4);
    expect(new Set(counts).size, `${name}: ${counts.join(', ')}`).toBe(1);
  }
});

it.each([[6], [60], [600]])('keeps the checkpoint branch rank on the last operation of audit 2a with %i items', (length) => {
  const label = `audit 2a shape with ${length} items`;
  const reprojections = measureAudit2a(length).checkpointBranchReprojections;
  if (knownRed.includes(label)) expect(reprojections, label).toBeGreaterThan(0);
  else expect(reprojections, label).toBe(0);
}, 120_000);
