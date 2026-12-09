// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it } from 'vitest';

import { containerForms } from '../../../__tests__/differential-probe/corpus/containerForms';
import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import type { ProbeForm, ProbeOperation } from '../../../__tests__/differential-probe/types';
import { blockedDownstream } from './fixtures/generalSchedule/blockedDownstream';
import { changingReturnEdge } from './fixtures/generalSchedule/changingReturnEdge';
import { createDiscoveryRing } from './fixtures/generalSchedule/createDiscoveryRing';
import { gateCallForms } from './fixtures/generalSchedule/gateCallForms';
import { heldLoopDiscovery } from './fixtures/generalSchedule/heldLoopDiscovery';
import { heldLoopRestart } from './fixtures/generalSchedule/heldLoopRestart';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';
import { readSemanticTrace } from './fixtures/generalSchedule/readSemanticTrace';
import { shapeCoverage } from './fixtures/generalSchedule/shapeCoverage';
import { scheduleObservation } from './fixtures/generalSchedule/scheduleObservation';

/** Two solutions are stable, and each Solve must choose the canonical one. */
const mutuallyGating: ProbeForm = {
  name: 'two stable answers and an unrelated write',
  schema: {
    type: 'object',
    properties: {
      a: { type: 'number', controls: { active: '../b !== 1' } },
      b: { type: 'number', controls: { active: '../a !== 1' } },
      other: { type: 'number' },
    },
  },
  data: { a: 1, b: 1, other: 0 },
  operations: [
    { path: '/other', value: 9 },
    {
      kind: 'batch',
      writes: [
        { path: '', value: { a: 0, b: 1, other: 0 } },
        { path: '', value: { a: 1, b: 1, other: 0 } },
      ],
    },
  ],
};

it.each([false, true])(
  'preserves the general calculation while reusing proven gate calls in reverse order %s',
  (reverse) => {
    const forms = [
      ...generateCorpus(true),
      mutuallyGating,
      createDiscoveryRing(20),
      createDiscoveryRing(33),
      heldLoopDiscovery,
      ...shapeCoverage.map(({ form }) => form),
      ...gateCallForms,
    ];
    for (const form of forms) {
      const withValidator = !('withoutValidator' in form && form.withoutValidator);
      const { calls: previousCalls, ...general } = replaySchedule(form, 'frozen', reverse, withValidator);
      const { calls, ...oracle } = replaySchedule(form, 'oracle', reverse, withValidator);
      expect(oracle, form.name).toEqual(general);
      expect(calls.length, form.name).toBeLessThanOrEqual(previousCalls.length);
    }
    const { calls } = replaySchedule(gateCallForms[0], 'oracle', reverse);
    const a = ['guard', '/properties/a/if', { mode: 'on' }];
    const b = ['guard', '/properties/b/if', { mode: 'on' }];
    const authored = reverse ? [b, a] : [a, b];
    expect(calls, JSON.stringify(calls)).toEqual([
      ...authored,
      ['guard', '/properties/a/if', { mode: 'off' }],
    ]);
    console.info('Gate call oracle corpus:', forms.length, 'forms; reverse:', reverse);
  },
);

it('keeps the context-derived child out of the self-typing if and in a published if', () => {
  const typing = replaySchedule(gateCallForms[2], 'retained');
  const published = replaySchedule(gateCallForms[3], 'retained');
  const storedCalls = typing.calls.filter((call) => Array.isArray(call) && call[0] === 'guard');
  expect(storedCalls.length).toBeGreaterThan(0);
  for (const call of storedCalls) expect(call).toEqual(['guard', '/if', {}]);
  const decisions = typing.layouts.flatMap(({ decisions }) => Array.isArray(decisions) ? decisions : []);
  expect(decisions.length).toBeGreaterThan(0);
  for (const pair of decisions) expect(pair[1]).toBe(false);
  for (const layout of typing.layouts) {
    if (!Array.isArray(layout.keys) || !Array.isArray(layout.edges))
      throw new Error('Expected the discovered relation');
    for (const [ordinal, key] of layout.keys.entries())
      if (typeof key === 'string' && key.includes('"if"'))
        expect(layout.edges[ordinal]).not.toContain(ordinal);
  }
  expect(published.calls).toContainEqual(['guard', '/if', { derived: 2 }]);
});

it.each([false, true])('matches the frozen schedule at every discovered layout and commit in reverse order %s', (reverse) => {
  const forms = [
    ...generateCorpus(true),
    mutuallyGating,
    createDiscoveryRing(20),
    createDiscoveryRing(33),
    heldLoopDiscovery,
  ];
  const corpus = [
    ...forms.map((form) => ({ classes: ['existing corpus'], form })),
    ...shapeCoverage,
    ...gateCallForms.map((form) => ({ classes: ['gate call evidence'], form })),
  ];
  const workByClass = new Map<
    string,
    { substituted: number; restarted: number; sourceBindings: number; relations: number; maxProjectedNodes: number }
  >();
  let solves = 0;
  let layouts = 0;
  for (const { classes, form } of corpus) {
    const withValidator = !('withoutValidator' in form && form.withoutValidator);
    const general = replaySchedule(form, 'frozen', reverse, withValidator);
    const oracle = replaySchedule(form, 'oracle', reverse, withValidator);
    const cold = replaySchedule(form, 'cold', reverse, withValidator);
    const full = replaySchedule(form, 'full', reverse, withValidator);
    const current = replaySchedule(form, 'retained', reverse, withValidator);
    expect(readSemanticTrace(current), form.name).toEqual(readSemanticTrace(general));
    expect(readSemanticTrace(cold), form.name + ' without a checkpoint').toEqual(readSemanticTrace(general));
    expect(readSemanticTrace(full), form.name + ' with full marking').toEqual(readSemanticTrace(general));
    expect(full.calls, form.name + ' all-marked calls').toEqual(oracle.calls);
    expect(current.calls, form.name + ' actual calls').toEqual(oracle.calls);
    solves += current.solves;
    layouts += current.layouts.length;
    const work = scheduleObservation.work;
    for (const shape of classes) {
      const total = workByClass.get(shape) ?? {
        substituted: 0,
        restarted: 0,
        sourceBindings: 0,
        relations: 0,
        maxProjectedNodes: 0,
      };
      total.substituted += work.substituted + work.omitted;
      total.restarted += work.restarted;
      total.sourceBindings += work.sourceBindingsSubstituted;
      total.relations += work.relationsSubstituted;
      total.maxProjectedNodes = Math.max(total.maxProjectedNodes, work.maxProjectedNodes);
      workByClass.set(shape, total);
    }
  }
  expect(solves).toBeGreaterThan(corpus.length);
  expect(layouts).toBeGreaterThan(solves);
  for (const [shape, work] of workByClass) {
    expect(work.sourceBindings, shape).toBeGreaterThan(0);
    expect(work.relations, shape).toBeGreaterThan(0);
    expect(work.substituted, shape).toBeGreaterThan(0);
  }
  console.info('Schedule corpus:', corpus.length, 'forms,', solves, 'Solves,', layouts, 'layouts');
  console.info('Schedule work by shape:', JSON.stringify([...workByClass]));
});

it('keeps the canonical charges when an already held loop skips physical sweeps', () => {
  const general = replaySchedule(heldLoopDiscovery, 'frozen');
  const fullRuns = scheduleObservation.loopRuns;
  const retained = replaySchedule(heldLoopDiscovery, 'retained');
  expect(retained).toEqual(general);
  expect(scheduleObservation.loopRuns).toBeLessThan(fullRuns);
});

it('keeps carried charges when discovery restarts a held loop', () => {
  const general = replaySchedule(heldLoopRestart, 'frozen');
  const retained = replaySchedule(heldLoopRestart, 'retained');
  expect(retained.layouts.length).toBeGreaterThan(retained.solves);
  expect(general.boundaries.at(-1)?.output).toEqual({
    grow: true,
    a: 2,
    b: 2,
    items: [{ score: 1 }],
  });
  expect(general.layouts.at(-1)).toMatchObject({
    charges: expect.arrayContaining([
      [expect.any(String), expect.objectContaining({ count: 3 })],
    ]),
  });
  expect(retained.layouts.at(-1)).toEqual(general.layouts.at(-1));
  expect(retained).toEqual(general);
});

it('replays a gate and formula together after independent array discovery', () => {
  const form: ProbeForm = {
    name: 'gate and formula in one loop beside a growing array',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'number', controls: { active: '../b !== 0' } },
        b: { type: 'number', controls: { derived: '../a ?? 1' } },
        grow: { type: 'boolean' },
        items: {
          type: 'array',
          items: { type: 'number' },
          controls: { derived: '../grow ? [7] : []' },
        },
      },
    },
    data: { a: 1, b: 1, grow: false, items: [] },
    operations: [{ path: '/grow', value: true }],
  };
  const general = replaySchedule(form, 'frozen');
  const retained = replaySchedule(form, 'retained');
  expect(general.layouts.length).toBeGreaterThan(general.solves);
  expect(general.boundaries.at(-1)?.output).toEqual({
    a: 1,
    b: 1,
    grow: true,
    items: [7],
  });
  expect(retained).toEqual(general);
});

it('restarts a loop when discovery changes an incoming value on the same edge', () => {
  const form: ProbeForm = {
    name: 'new array item interpretation changes a consumed value',
    schema: {
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            derived: '../items/0 === null ? 2 : Math.min(../b ?? 1, 1)',
          },
        },
        b: { type: 'number', controls: { derived: '../a ?? 1' } },
        grow: { type: 'boolean' },
        items: {
          type: 'array',
          items: { type: 'number' },
          controls: { derived: '../grow ? ["bad"] : []' },
        },
      },
    },
    data: { a: 1, b: 1, grow: false, items: [] },
    operations: [{ path: '/grow', value: true }],
  };
  const general = replaySchedule(form, 'frozen');
  expect(general.layouts.length).toBeGreaterThan(general.solves);
  expect(general.boundaries.at(-1)?.output).toEqual({
    a: 2,
    b: 2,
    grow: true,
    items: [null],
  });
  expect(replaySchedule(form, 'retained')).toEqual(general);
});

it('rebinds the register table when a discovered position changes a return edge', () => {
  const general = replaySchedule(changingReturnEdge, 'frozen');
  const retained = replaySchedule(changingReturnEdge, 'retained');
  expect(retained.layouts.length).toBeGreaterThan(retained.solves);
  expect(retained).toEqual(general);
});

it('invalidates an edgeless graph when an inserted item installs a writer', () => {
  const form: ProbeForm = {
    name: 'positional source installs a formula read by an existing field',
    schema: {
      type: 'object',
      properties: {
        total: { type: 'number', controls: { derived: '../items/0 ?? 1' } },
        items: {
          type: 'array',
          items: { type: 'number', controls: { derived: '2' } },
        },
      },
    },
    data: { total: 1, items: [] },
    operations: [
      { kind: 'insert', path: '/items', index: 0, value: 0 },
      { kind: 'remove', path: '/items', index: 0 },
      { kind: 'insert', path: '/items', index: 0, value: 0 },
    ],
  };
  const general = replaySchedule(form, 'frozen');
  expect(general.boundaries.at(-1)?.output).toEqual({ total: 2, items: [2] });
  expect(replaySchedule(form, 'retained')).toEqual(general);
});

it('withdraws a certificate when a new writer preserves its consumed value', () => {
  const form: ProbeForm = {
    name: 'new writer supplies the previous fallback value',
    schema: {
      type: 'object',
      properties: {
        total: { type: 'number', controls: { derived: '../items/0 ?? 1' } },
        items: {
          type: 'array',
          options: { omitTrailingEmpty: true },
          items: { type: 'number', controls: { derived: 'undefined' } },
        },
      },
    },
    data: { total: 1, items: [] },
    operations: [{ kind: 'insert', path: '/items', index: 0, value: undefined }],
  };
  const general = replaySchedule(form, 'frozen');
  expect(replaySchedule(form, 'retained')).toEqual(general);
  expect(scheduleObservation.work.substituted).toBe(0);
});

it('retains exactly the live scalar incidences through repeated positional churn', () => {
  const operations: ProbeOperation[] = [];
  for (let cycle = 0; cycle < 24; cycle++) {
    operations.push(
      { kind: 'insert', path: '/items', index: 0, value: cycle },
      { kind: 'remove', path: '/items', index: 0 },
    );
  }
  const form: ProbeForm = {
    name: 'fixed scalar certificates beside changing array membership',
    schema: {
      type: 'object',
      properties: {
        seed: { type: 'number' },
        scalar: { type: 'number', controls: { derived: '../seed + 1' } },
        on: { type: 'boolean' },
        items: { type: 'array', items: { type: 'number' } },
      },
    },
    data: { seed: 1, scalar: 2, on: false, items: [0, 1] },
    operations,
  };
  const general = replaySchedule(form, 'frozen');
  expect(replaySchedule(form, 'retained')).toEqual(general);
  expect(scheduleObservation.bindingSizes).toEqual(
    Array.from({ length: operations.length + 1 }, () => 3),
  );
});

it('retires unpublished child source bindings before the next automatic write', () => {
  const form = containerForms().find(({ name }) => name === 'automatic-write-under-null');
  if (!form) throw new Error('Missing nullable-container history');
  const frozen = replaySchedule(form, 'frozen');
  expect(frozen.solutions[1]).toMatchObject({ nextInstance: 7 });
  expect(replaySchedule(form, 'retained')).toEqual(frozen);
  expect(scheduleObservation.retainedRetiredSlots).toEqual([]);
});

it('retires completed array certificates through repeated positional churn', () => {
  const operations: ProbeOperation[] = [];
  for (let cycle = 0; cycle < 24; cycle++)
    operations.push(
      { kind: 'insert', path: '/items', index: 0, value: 1 },
      { kind: 'remove', path: '/items', index: 0 },
    );
  const form: ProbeForm = {
    name: 'held array certificates',
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { type: 'number', controls: { derived: '1' } },
        },
      },
    },
    data: { items: [1, 1, 1] },
    operations,
  };
  const general = replaySchedule(form, 'frozen');
  expect(replaySchedule(form, 'retained')).toEqual(general);
  expect(scheduleObservation.certificateSizes).toEqual([
    3,
    ...Array.from({ length: 24 }, () => [4, 3]).flat(),
  ]);
});

it('rebuilds from caller sources after a failed first Solve', () => {
  const form: ProbeForm = {
    ...blockedDownstream,
    schema: {
      ...blockedDownstream.schema,
      properties: {
        ...blockedDownstream.schema.properties,
        independent: { type: 'number' },
      },
    },
    data: { ...blockedDownstream.data, independent: 1 },
    operations: [
      { path: '', value: { ...blockedDownstream.data, t: true, independent: 2 } },
      { path: '/t', value: false },
    ],
  };
  const reference = replaySchedule(form, 'frozen');
  expect(reference.boundaries.at(-1)?.output).toMatchObject({
    t: false,
    independent: 2,
  });
  expect(replaySchedule(form, 'retained')).toEqual(reference);
});
