import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import * as compiler from '../../../../prepare/utils/compileGraph';
import { compileRoot } from '../../../../prepare/utils/compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from '../../../../prepare/utils/compileGraph/utils/readAdmissionFeatures';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';
import { recordInputs } from './fixtures/recordInputs';
import { countCalculationCalls, runCounted } from './fixtures/stopInputs';
import { stopRecordedInputs } from './fixtures/stopRecordedInputs';

beforeAll(countCalculationCalls, 120_000);
beforeEach(() => {
  vi.spyOn(compiler, 'compileGraph').mockImplementation((input) =>
    compileRoot(input, readAdmissionFeatures(input.root)),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});

const ref = { $ref: '#/$defs/N' };
const next = { ...ref, controls: { active: '../v === 1' } };
const form = (node: object) => ({
  type: 'object',
  properties: { top: ref, on: NUMBER, memo: NUMBER },
  $defs: { N: node },
});
const gate = { controls: { active: '/on === 1' } };
const stops = (guarded: boolean) => ({
  schema: form({
    type: 'object',
    properties: { v: NUMBER, h: NUMBER, next },
    ...(guarded ? gate : {}),
  }),
  initial: { on: 1, top: { v: 0 } },
  steps: [
    { merge: { top: { v: 1, next: { v: 1, next: { v: 0, h: 8, x: 1 } } } } },
    { set: [['top', 'v'], 0] },
    { set: [['top', 'v'], 1] },
  ],
});
const row = (v: number, next: object[]) => ({ v, x: 1, h: 2, next });
const fragment = {
  schema: form({
    type: 'object',
    properties: {
      v: NUMBER,
      h: { ...NUMBER, controls: { active: '../x === 1' } },
    },
    allOf: [{ ...gate, properties: { next: { type: 'array', items: ref } } }],
  }),
  initial: { top: row(1, [row(0, [row(1, [row(0, [])])])]), on: 0 },
  steps: [1, 0, 1].map((value) => ({ set: ['on', value] })),
};

it.each([
  { name: 'a recursive property', ...stops(false) },
  { name: 'a property with a forwarded decision', ...stops(true) },
  { name: 'a list inside a fragment', ...fragment },
])(
  'undoes every call and accepts the same inputs again for $name',
  (answer) => {
    const recorded = recordInputs({ ...answer, reads: [] });
    if (typeof recorded === 'string') throw new Error(recorded);
    expect(recorded.inputs).toHaveLength(1 + answer.steps.length);
    let total = 0;
    const { stops, differences } = stopRecordedInputs(
      recorded,
      (calls, index) => {
        total += calls.length;
        if (index === 1)
          expect(
            calls.filter((name) => name === 'instantiate').length,
          ).toBeGreaterThanOrEqual(2);
        return [...calls.keys()];
      },
    );
    expect(differences).toEqual([]);
    expect(stops).toHaveLength(total);
  },
  300_000,
);

it('does the same work to open, close and reopen the last of one or a thousand rows', () => {
  const schema = {
    type: 'object',
    properties: { top: { type: 'array', items: ref } },
    $defs: { N: { type: 'object', properties: { v: NUMBER, next } } },
  };
  const measure = (width: number) => {
    // The first use of a selection populates the graph's cache. Each width starts with its own graph.
    const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
    const engine = mount(compiled, {
      top: Array.from({ length: width }, () => ({ v: 0 })),
    });
    const before = engine.state!.liveCount;
    return [1, 0, 1].map((value) => {
      const { calls, result } = runCounted(
        () =>
          run(engine, {
            kind: 'write',
            mode: 'replace',
            origin: 'call',
            target: { segments: ['top', width - 1, 'v'] },
            value,
          }),
        false,
      );
      expect(result).toMatchObject({ kind: 'settled', reports: [] });
      expect(engine.state!.liveCount).toBe(before + value * 2);
      expect(calls).toContain('recordFlip');
      return calls.length;
    });
  };
  const small = measure(1);
  expect(measure(1_000)).toEqual(small);
}, 120_000);
