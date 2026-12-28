import { beforeEach, expect, it, vi } from 'vitest';

import type * as places from '../../commit/utils/keepOutput/readPlace';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';
import type * as positions from '../../../../structures/state/utils/address/readChildPosition';
import type * as members from '../../../../structures/state/utils/readings/readUnownedValue/readStep';
import type * as addresses from '../utils/snapshot/enqueueChangedReaders/compareAddress';

/**
 * How often an address was compared, a level of an unowned value was followed, a held place was read, and an occurrence was
 * asked for its place among its siblings.
 */
const calls = vi.hoisted(() => ({ compare: 0, step: 0, place: 0, position: 0 }));
vi.mock('../utils/snapshot/enqueueChangedReaders/compareAddress', async (load) => {
  const { compareAddress } = await load<typeof addresses>();
  return {
    compareAddress: (...call: Parameters<typeof compareAddress>) => {
      calls.compare++;
      return compareAddress(...call);
    },
  };
});
vi.mock('../../../../structures/state/utils/readings/readUnownedValue/readStep', async (load) => {
  const { readStep } = await load<typeof members>();
  return {
    readStep: (...call: Parameters<typeof readStep>) => {
      calls.step++;
      return readStep(...call);
    },
  };
});
vi.mock('../../commit/utils/keepOutput/readPlace', async (load) => {
  const { readPlace } = await load<typeof places>();
  return {
    readPlace: (...call: Parameters<typeof readPlace>) => {
      calls.place++;
      return readPlace(...call);
    },
  };
});
vi.mock('../../../../structures/state/utils/address/readChildPosition', async (load) => {
  const { readChildPosition } = await load<typeof positions>();
  return {
    readChildPosition: (...call: Parameters<typeof readChildPosition>) => {
      calls.position++;
      return readChildPosition(...call);
    },
  };
});
beforeEach(() => void Object.assign(calls, { compare: 0, step: 0, place: 0, position: 0 }));

type Schema = Parameters<typeof compileForm>[0];
const NODE = {
  type: 'object',
  properties: {
    v: NUMBER,
    next: { $ref: '#/$defs/node', controls: { active: '../v === 1' } },
  },
};
/** A chain of open levels with a value of its own at the top and at the last level, which holds one more. */
const nest = (levels: number, top: number, last: number): object =>
  levels === 0
    ? { v: last, next: { v: 0 } }
    : { v: top, next: nest(levels - 1, 1, last) };
/** Count the work of one input at 8, 16 and 32 levels. */
const countLevels = (
  open: (levels: number) => ReturnType<typeof mount>,
  value: (levels: number) => readonly [segments: string[], value: unknown],
) =>
  [8, 16, 32].map((levels) => {
    const form = open(levels);
    const [segments, given] = value(levels);
    Object.assign(calls, { compare: 0, step: 0, place: 0, position: 0 });
    run(form, {
      kind: 'write',
      origin: 'call',
      mode: 'replace',
      target: { segments },
      value: given,
    });
    return { ...calls };
  });
/** Expect each count to grow by the same amount for each further level. */
function expectLinear(counts: readonly (typeof calls)[]): void {
  const [few, some, many] = counts;
  for (const name of ['compare', 'step', 'place', 'position'] as const)
    expect([name, many[name] - some[name]]).toEqual([
      name,
      2 * (some[name] - few[name]),
    ]);
}

it.each([
  ['opens at its top', 0, 1, 1, 0],
  ['closes at its top', 1, 0, 1, 0],
  ['opens at its last level', 1, 1, 0, 1],
])('does the same work for each level of a chain that %s', (_, top, given, last, depth) => {
  const compiled = compileForm({
    type: 'object',
    properties: { c: { $ref: '#/$defs/node' } },
    $defs: { node: NODE },
  } as unknown as Schema);
  expectLinear(
    countLevels(
      (levels) => mount(compiled, { c: nest(levels, top, last) }),
      (levels) => [['c', ...Array.from({ length: depth * levels }, () => 'next'), 'v'], given],
    ),
  );
});

it('does the same work for each object a write below them makes', () => {
  const deep = (levels: number): object => ({
    type: 'object',
    properties: { v: NUMBER, ...(levels > 0 ? { next: deep(levels - 1) } : {}) },
  });
  expectLinear(
    countLevels(
      (levels) => mount(compileForm(deep(levels) as Schema), {}),
      (levels) => [[...Array.from({ length: levels }, () => 'next'), 'v'], 1],
    ),
  );
});
