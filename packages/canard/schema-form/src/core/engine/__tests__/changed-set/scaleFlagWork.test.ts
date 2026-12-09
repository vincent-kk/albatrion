// The work flags add per measured operation at 64, 256 and 1,024, counted where the scale table has
// no counter: (a) the facts of a flag's proof that `agreesWithHeldEvidence` compares by identity
// with its held evidence, one per fact the product reaches (no form here has a gate, so every
// agreement counted is a flag's), and
// (b) the fields and declarations that `collectFlags` visits when a Solve collects the relation.
// Each row states whether a count grows with n on a fixed change; the counts are pinned as measured.
import { describe, expect, it, vi } from 'vitest';

import type { GateProof } from '../../settle/solve/types/checkpointRegister';
import '../scale-table/fixtures/counts/countCommitWork';
import '../scale-table/fixtures/counts/countDeliveryWork';
import '../scale-table/fixtures/counts/countGraphWork';
import '../scale-table/fixtures/counts/countProjectionWork';
import '../scale-table/fixtures/counts/countPublicationWork';
import '../scale-table/fixtures/counts/countScheduleWork';
import '../scale-table/fixtures/counts/countSolverWork';
import { measurement } from '../scale-table/fixtures/counts/counts';
import { measureScenario } from '../scale-table/fixtures/measureScenario';
import { requireNode } from '../scale-table/fixtures/scenarios/requireNode';
import type { Scenario } from '../scale-table/fixtures/scenarios/types';
import { createScaleFlagForm } from './fixtures/flags/createScaleFlagForm';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

/** Work of the measured operation: flag comparisons and the flag collection walk. */
const work = {
  comparisons: 0,
  collections: 0, fieldsVisited: 0, declarationsVisited: 0,
};

/** Calls of the own-target row's flag expression in the measured operation. */
let evaluations = 0;

vi.mock('../../settle/solve/utils/selection/agreesWithHeldEvidence', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/selection/agreesWithHeldEvidence')>();
  const agreesWithHeldEvidence: typeof actual.agreesWithHeldEvidence = (state, held, proof): held is GateProof => {
    if (!measurement.current) return actual.agreesWithHeldEvidence(state, held, proof);
    // The product walks the facts with `every`; this copy counts each fact it reaches.
    const counted: GateProof = Object.assign([...proof], {
      every: (compare: (fact: unknown, index: number, facts: readonly unknown[]) => unknown) =>
        proof.every((fact, index, facts) => (work.comparisons++, compare(fact, index, facts))),
    });
    return actual.agreesWithHeldEvidence(state, held, counted);
  };
  return { ...actual, agreesWithHeldEvidence };
});

vi.mock('../../settle/solve/utils/flags/collectFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/flags/collectFlags')>();
  const collectFlags: typeof actual.collectFlags = (state, root) => {
    if (measurement.current) {
      work.collections++;
      const pending = [root];
      for (const field of pending) {
        pending.push(...(field.equationChildren ?? field.children));
        work.fieldsVisited++;
        work.declarationsVisited += field.declarations.length;
      }
    }
    return actual.collectFlags(state, root);
  };
  return { ...actual, collectFlags };
});

const SIZES = [64, 256, 1024] as const;

/**
 * A flag reading a whole array of n numbers, beside an unrelated leaf.
 * @param size - Length of the array
 * @returns Schema and load value
 */
function createArrayFlagForm(size: number): Pick<Scenario, 'schema' | 'initialValue'> {
  return {
    schema: {
      type: 'object',
      properties: {
        list: { type: 'array', items: { type: 'number' } },
        u: { type: 'string' },
        f: { type: 'string', controls: { visible: '../list !== undefined' } },
      },
    },
    initialValue: { list: Array.from({ length: size }, (_, index) => index), u: '', f: '' },
  };
}

/** (a) The comparison rows: one flag reading an array of n, and n flags reading the context. */
const COMPARISON_ROWS: Readonly<Record<string, (size: number) => Scenario>> = {
  'array read, an unrelated leaf written': (size) => ({
    description: 'write u, which the flag does not read',
    ...createArrayFlagForm(size),
    prepare(root) {
      const node = requireNode(root, '/u');
      return () => node.setValue('a');
    },
  }),
  'array read, one item changed': (size) => ({
    description: 'write one item of the array the flag reads',
    ...createArrayFlagForm(size),
    prepare(root) {
      const node = requireNode(root, '/list/3');
      return () => node.setValue(99);
    },
  }),
  'n flags reading the context, a context change': (size) => ({
    description: 'change the context that every flag reads',
    ...createScaleFlagForm(size),
    context: { shown: true, k: 0 },
    schema: {
      type: 'object',
      properties: Object.fromEntries(Array.from({ length: size }, (_, index) => [
        `v${index}`, { type: 'number', controls: { visible: '@.shown' } },
      ])),
    },
    prepare(root, engine) {
      return () => engine.setContext!(root, { shown: true, k: 1 });
    },
  }),
};

/**
 * The cost of deciding a flag whose reading is a container: writing f, whose liveness and selection
 * the flag reads, hands the flag a list reading with equal content in a new array. The flag calls
 * the context probe `decide`, which counts the evaluations of the measured operation.
 */
const createOwnTargetWrite = (size: number): Scenario => {
  const form = createArrayFlagForm(size);
  const { properties } = form.schema as { properties: Record<string, object> };
  return {
    description: 'write f, whose liveness and selection the flag reads',
    schema: { type: 'object', properties: { ...properties, f: { type: 'string', controls: { visible: '@.decide(../list)' } } } },
    initialValue: form.initialValue,
    context: { decide: (list: unknown) => (measurement.current && evaluations++, list !== undefined) },
    prepare(root) {
      const node = requireNode(root, '/f');
      return () => node.setValue('a');
    },
  };
};

/** (b) The scale flags rows, and an array push that changes the layout. */
const COLLECTION_ROWS: Readonly<Record<string, (size: number) => Scenario>> = {
  load: (size) => ({ description: 'load n flagged leaves', ...createScaleFlagForm(size) }),
  'write a leaf no flag reads': (size) => ({
    description: 'write the last leaf, which no flag reads',
    ...createScaleFlagForm(size),
    prepare(root) {
      const node = requireNode(root, `/v${size - 1}`);
      return () => node.setValue(1);
    },
  }),
  'write a leaf one flag reads': (size) => ({
    description: 'write a middle leaf, which the next leaf\'s flag reads',
    ...createScaleFlagForm(size),
    prepare(root) {
      const node = requireNode(root, `/v${size / 2}`);
      return () => node.setValue(1);
    },
  }),
  'context change': (size) => ({
    description: 'change the context, which only v0\'s flag reads',
    ...createScaleFlagForm(size),
    prepare(root, engine) {
      return () => engine.setContext!(root, { shown: false });
    },
  }),
  'array push that changes the layout': (size) => {
    const form = createScaleFlagForm(size);
    const { properties } = form.schema as { properties: Record<string, object> };
    return {
      description: 'push an item to an array beside the n flagged leaves',
      schema: { type: 'object', properties: { ...properties, items: { type: 'array', items: { type: 'number' } } } },
      initialValue: { ...(form.initialValue as object), items: [0] },
      context: form.context,
      prepare(root) {
        const node = requireNode(root, '/items');
        return () => node.setValue([0, 1]);
      },
    };
  },
};

/**
 * Count one row at one size.
 * @param createScenario - The row's scenario factory
 * @param size - The row's n
 * @returns Solves of the operation and the flag work counted in them
 */
function measureRow(createScenario: (size: number) => Scenario, size: number) {
  for (const key of Object.keys(work) as (keyof typeof work)[]) work[key] = 0;
  evaluations = 0;
  const counts = measureScenario(createScenario(size));
  if (counts === 'over the time cap') throw new Error(`size ${size} is over the time cap`);
  return { solves: counts.solves, ...work };
}

describe('flag work per measured operation at 64, 256 and 1,024', () => {
  for (const [family, rows] of [['comparison', COMPARISON_ROWS], ['collection', COLLECTION_ROWS]] as const)
    for (const [name, createScenario] of Object.entries(rows))
      it(`${family}: ${name}`, () => {
        const observed = Object.fromEntries(SIZES.map((size) => [size, measureRow(createScenario, size)]));
        dumpObserved(`scale flag work ${family} ${name}`, observed);
        expect(observed).toEqual((family === 'comparison' ? COMPARISON_WORK : COLLECTION_WORK)[name]);
      }, 120_000);

  // A decision compares a consumed fact by identity (decisions.md, flags): the new array disagrees at
  // the last reading, so the agreement compares the same eight facts at every size (the six of the
  // binding header, the context the probe is read from, the list) and the flag is evaluated once.
  it('comparison: array read, the flag\'s own target written: deciding a flag whose reading is a container compares the same facts at every n and evaluates it once', () => {
    const observed = Object.fromEntries(SIZES.map((size) => {
      const { solves, comparisons, collections, fieldsVisited, declarationsVisited } = measureRow(createOwnTargetWrite, size);
      return [size, { solves, comparisons, evaluations, collections, fieldsVisited, declarationsVisited }];
    }));
    dumpObserved('scale flag work comparison array read, the flag\'s own target written', observed);
    expect(observed).toEqual({
      64: { solves: 1, comparisons: 8, evaluations: 1, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
      256: { solves: 1, comparisons: 8, evaluations: 1, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
      1024: { solves: 1, comparisons: 8, evaluations: 1, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    });
  }, 120_000);
});

/**
 * (a) Counts by row and size, measured. An agreement compares at most the seven facts of a flag's
 * proof (expression, host, its slot, lifetime and template, the reading count, the reading), each
 * by identity, so a changed item compares seven at every n and an unrelated write reaches none.
 * The context row grows with n only because the change reaches n flags (7n comparisons).
 */
const COMPARISON_WORK: Readonly<Record<string, unknown>> = {
  'array read, an unrelated leaf written': {
    64: { solves: 1, comparisons: 0, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    256: { solves: 1, comparisons: 0, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    1024: { solves: 1, comparisons: 0, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
  },
  'array read, one item changed': {
    64: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    256: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    1024: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
  },
  'n flags reading the context, a context change': {
    64: { solves: 1, comparisons: 448, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    256: { solves: 1, comparisons: 1792, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    1024: { solves: 1, comparisons: 7168, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
  },
};

/**
 * (b) Counts by row and size, measured. Collection runs only when the relation is collected again:
 * at the load and when a write changes the layout, where it visits every field and declaration of
 * the form (n + 1, or n + 4 with the array and its two items), so the array push grows with n on a
 * fixed change; a write that keeps the layout and a context change collect nothing.
 */
const COLLECTION_WORK: Readonly<Record<string, unknown>> = {
  'load': {
    64: { solves: 1, comparisons: 0, collections: 1, fieldsVisited: 65, declarationsVisited: 65 },
    256: { solves: 1, comparisons: 0, collections: 1, fieldsVisited: 257, declarationsVisited: 257 },
    1024: { solves: 1, comparisons: 0, collections: 1, fieldsVisited: 1025, declarationsVisited: 1025 },
  },
  'write a leaf no flag reads': {
    64: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    256: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    1024: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
  },
  'write a leaf one flag reads': {
    64: { solves: 1, comparisons: 14, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    256: { solves: 1, comparisons: 14, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    1024: { solves: 1, comparisons: 14, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
  },
  'context change': {
    64: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    256: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
    1024: { solves: 1, comparisons: 7, collections: 0, fieldsVisited: 0, declarationsVisited: 0 },
  },
  'array push that changes the layout': {
    64: { solves: 1, comparisons: 0, collections: 1, fieldsVisited: 68, declarationsVisited: 68 },
    256: { solves: 1, comparisons: 0, collections: 1, fieldsVisited: 260, declarationsVisited: 260 },
    1024: { solves: 1, comparisons: 0, collections: 1, fieldsVisited: 1028, declarationsVisited: 1028 },
  },
};
