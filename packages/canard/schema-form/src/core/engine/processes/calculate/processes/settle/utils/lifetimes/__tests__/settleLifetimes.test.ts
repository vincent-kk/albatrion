import { describe, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { compileForm } from '../../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../../operate/utils/__tests__/fixtures/drawnInputs';
import { readLifetimeOriginal } from '../readLifetimeOriginal';
import type * as refs from '../readRef';

/** How often a field was asked for the lifetime it holds. */
const calls = vi.hoisted(() => ({ ref: 0 }));
vi.mock('../readRef', async (load) => {
  const { readRef } = await load<typeof refs>();
  return {
    readRef: (...call: Parameters<typeof readRef>) => {
      calls.ref++;
      return readRef(...call);
    },
  };
});

const open = (properties: object, value: object): EngineState =>
  mount(
    compileForm({ type: 'object', properties } as Parameters<
      typeof compileForm
    >[0]),
    value,
  );
const write = (
  path: string,
  value: unknown,
  mode: 'replace' | 'merge' = 'replace',
): OperationInput => ({
  kind: 'write',
  origin: 'call',
  mode,
  target: { segments: path.split('/').filter(Boolean) },
  value,
});
/** Give a form an input and list by address what began and what ended. */
function settle(form: EngineState, input: OperationInput) {
  const listPaths = () =>
    new Map(
      [...form.readings].map(([ref, { segments }]) => [
        ref,
        '/' + segments.join('/'),
      ]),
    );
  const before = listPaths();
  const outcome = run(form, input);
  if (outcome.kind !== 'settled') throw new Error(outcome.kind);
  const after = listPaths();
  return {
    began: outcome.arrivals.map((ref) => after.get(ref)),
    ended: outcome.departures.map(({ ref }) => before.get(ref)),
  };
}

const LIST = { type: 'array', items: NUMBER };
const NESTED = {
  type: 'array',
  items: { type: 'object', properties: { l: LIST } },
};
/** Fills two lists while the field is 1 and empties them otherwise, the later one of the layout first. */
const fill = (value: unknown) =>
  value === 1
    ? { '/b': [{ l: [2] }, { l: [3] }], '/a': [1] }
    : { '/b': [], '/a': [] };

describe.each([
  ['no condition', {}],
  ['a condition on another field', { controls: { active: '/n === 7' } }],
])('in a form with %s', (_, other) => {
  it('lists what began and what ended in the order of the layout', () => {
    const form = open(
      {
        n: { ...NUMBER, controls: { inject: fill } },
        a: LIST,
        b: NESTED,
        z: { ...NUMBER, ...other },
      },
      { n: 0 },
    );
    const rows = ['/a/0', '/b/0', '/b/0/l', '/b/0/l/0', '/b/1', '/b/1/l', '/b/1/l/0'];
    expect(settle(form, write('/n', 1))).toEqual({ began: rows, ended: [] });
    expect(settle(form, write('/n', 0))).toEqual({ began: [], ended: rows });
  });

  it('asks no row for its lifetime when a key beside the rows changes', () => {
    const [few, many] = [8, 64].map((count) => {
      const form = open(
        { k: NUMBER, rows: NESTED, z: { ...NUMBER, ...other } },
        { k: 0, rows: Array.from({ length: count }, () => ({ l: [1] })) },
      );
      calls.ref = 0;
      expect(settle(form, write('', { k: 1 }, 'merge'))).toEqual({
        began: [],
        ended: [],
      });
      return calls.ref;
    });
    expect(many).toBe(few);
  });
});

it('gives each ended field the original it had, a moved row its new address, and a new row its own lifetime', () => {
  const form = open(
    { rows: { type: 'array', items: { type: 'object', properties: { a: NUMBER } } } },
    { rows: [{ a: 1 }, { a: 2 }, { a: 3 }] },
  );
  const read = () =>
    [...form.readings.values()]
      .filter(({ segments }) => segments.length === 3)
      .map(({ segments, value }) => [segments[1], value]);
  const outcome = run(form, {
    kind: 'array',
    target: { segments: ['rows'] },
    verb: { kind: 'remove', index: 1 },
  });
  expect(outcome).toMatchObject({
    departures: [{ original: { a: 2 } }, { original: 2 }],
    relocations: [
      { previousSegments: ['rows', 2] },
      { previousSegments: ['rows', 2, 'a'] },
    ],
    arrivals: [],
  });
  expect(read()).toEqual([
    [0, 1],
    [1, 3],
  ]);
  expect(
    settle(form, {
      kind: 'array',
      target: { segments: ['rows'] },
      verb: { kind: 'insert', index: 0, value: { a: 4 } },
    }),
  ).toEqual({ began: ['/rows/0', '/rows/0/a'], ended: [] });
});

/** Every published field in the order of the layout, by address, with the original it has. */
function listLayout(form: EngineState): (readonly [path: string, original: unknown])[] {
  const fields: (readonly [string, unknown])[] = [];
  const visit = (ref: number): void => {
    const { segments, childRefs } = form.readings.get(ref)!;
    fields.push(['/' + segments.join('/'), readLifetimeOriginal(form, form.state!, ref)]);
    for (const child of childRefs ?? []) visit(child);
  };
  visit(0);
  return fields;
}

describe('what ended below a parent that turned to another kind', () => {
  const handled = { ...NUMBER, controls: { inject: () => undefined } };
  const numbers = { type: 'array', items: NUMBER };
  const mixed = (...type: string[]) => ({
    type,
    properties: { a: handled, l: numbers, o: { type: 'object', properties: { b: NUMBER } } },
    items: NUMBER,
  });
  const HELD = { a: 3, l: [1, 2], o: { b: 4 } };
  /** One address whose type a condition decides. */
  const chosen = (...types: object[]) => ({
    allOf: types.map((m, index) => ({
      controls: { active: '/box/on === ' + index },
      properties: { m },
    })),
  });
  const fields = mixed('object');
  it.each([
    ['an object to an empty list', { properties: { m: mixed('object', 'array') } }, HELD, []],
    ['an object to a list', { properties: { m: mixed('object', 'array') } }, HELD, [5, 6]],
    ['a list to an object', { properties: { m: mixed('object', 'array') } }, [5, 6], HELD],
    ['an object to null', { properties: { m: mixed('object', 'array', 'null') } }, HELD, null],
    ['an object to a number', chosen(fields, NUMBER), HELD, 7],
    ['a list to a number', chosen(numbers, NUMBER), [5, 6], 7],
    ['an object to a list of another declaration', chosen(fields, numbers), HELD, [5, 6]],
  ])('is told as it stood before the input: %s', (_, more, from, to) => {
    const form = open(
      { z: numbers, box: { type: 'object', ...more }, k: numbers },
      { z: [1], box: { on: 0, m: from }, k: [8, 9] },
    );
    for (const [on, value] of [[1, to], [0, from], [1, to]] as const) {
      const before = listLayout(form);
      const pathByRef = new Map([...form.readings].map(([ref, { segments }]) => [ref, '/' + segments.join('/')]));
      // The lists beside it lose their rows in the same input.
      const outcome = run(form, write('', { z: [], box: { on, m: value }, k: [8] }));
      if (outcome.kind !== 'settled') throw new Error(outcome.kind);
      const told = outcome.departures.map(({ ref, original }) => [pathByRef.get(ref)!, original] as const);
      const names = new Set(told.map(([path]) => path));
      // An empty list and null hold no field that could end.
      if (on === 1) expect([...names].some((path) => path.startsWith('/box/m/'))).toBe(true);
      expect(told).toEqual(before.filter(([path]) => names.has(path)));
      run(form, write('', { z: [1], box: { on, m: value }, k: [8, 9] }));
    }
  });
});
