import { expect, it } from 'vitest';

import { fieldNodeFactory } from '../../../../surface';
import type { SolveInput } from '../../types/solve';
import type { FieldSource } from '../../types/sourceState';
import { solve } from '../solve';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { stronglyConnected } from '../utils/graph/stronglyConnected';
import { freezeSolveInput } from './freezeSolveInput';
import { makeSolveInput } from './makeSolveInput';

/** Two independent formulas, with a third declaration reading both results. */
const form = {
  type: 'object',
  properties: {
    seed: { type: 'number' },
    first: { type: 'number', controls: { derived: '../seed + 1' } },
    second: { type: 'number', controls: { derived: '../seed * 2' } },
    combined: { type: 'number', controls: { derived: '../first + ../second' } },
  },
};

it('Solve leaves installed sources untouched', () => {
  const input = freezeSolveInput(makeSolveInput(form, { seed: 3 }));
  const sources = [...input.sources];
  const memory = [...input.memory];
  expect(() => solve(input)).not.toThrow();
  expect([...input.sources]).toEqual(sources);
  expect([...input.memory]).toEqual(memory);
  expect(Object.isFrozen(input.sources.get('root')?.value)).toBe(true);
});

it('returns equal results for repeated calls with the same input', () => {
  const input = freezeSolveInput(makeSolveInput(form, { seed: 4 }));
  expect(solve(input)).toEqual(solve(input));
});

it('does not write any node record field exposed through a source adapter', () => {
  const input = makeSolveInput({ type: 'string' }, 'held');
  const record = fieldNodeFactory(input.blueprint, {
    diagnostics: { status: 'stable' },
    loadSnapshot: 'held',
  });
  const source = input.sources.get('root');
  if (!source) throw new Error('Expected an installed root source');
  const recordSource = new Proxy<FieldSource>(source, {
    set: (_, key, value) => Reflect.set(record, key, value),
    defineProperty: (_, key, descriptor) =>
      Reflect.defineProperty(record, key, descriptor),
    deleteProperty: (_, key) => Reflect.deleteProperty(record, key),
  });
  const before = Object.getOwnPropertyDescriptors(record);
  const result = solve({
    ...input,
    sources: new Map([['root', recordSource]]),
  });
  expect(result.kind).toBe('solved');
  expect(Object.getOwnPropertyDescriptors(record)).toEqual(before);
});

it('produces equal observations under two independent-component orders', () => {
  const edges = [[], [], [0, 1]];
  expect(stronglyConnected(edges)).toEqual([[0], [1], [2]]);
  expect(stronglyConnected(edges, true)).toEqual([[1], [0], [2]]);
  const input = freezeSolveInput(makeSolveInput(form, { seed: 5 }));
  expect(calculateSolution(input, true)).toEqual(solve(input));
});

it('gets the same solution when deterministic slot lookups are counted and replayed', () => {
  const input = makeSolveInput(
    {
      ...form,
      properties: {
        ...form.properties,
        rows: {
          type: 'array',
          items: { type: 'number' },
          controls: { derived: '[../combined]' },
        },
      },
    },
    { seed: 5 },
  );
  const expected = solve(input);
  expect(expected.kind).toBe('solved');
  if (expected.kind !== 'solved')
    throw new Error('Expected the array layout to settle');
  expect(expected.view.output).toMatchObject({ rows: [16] });
  const lookups = new Map<string, string>();
  let calls = 0;
  const resolveSourceSlot: SolveInput['resolveSourceSlot'] = (
    ...parameters
  ) => {
    const key = JSON.stringify(parameters);
    const slot = input.resolveSourceSlot(...parameters);
    expect(input.resolveSourceSlot(...parameters)).toBe(slot);
    expect(lookups.get(key) ?? slot).toBe(slot);
    lookups.set(key, slot);
    calls++;
    return slot;
  };
  expect(solve({ ...input, resolveSourceSlot })).toEqual(expected);
  expect(calls).toBeGreaterThan(lookups.size);
  expect(
    solve({
      ...input,
      resolveSourceSlot: (...parameters) => {
        const slot = lookups.get(JSON.stringify(parameters));
        if (slot === undefined)
          throw new Error('Solve requested an unrecorded binding');
        return slot;
      },
    }),
  ).toEqual(expected);
});
