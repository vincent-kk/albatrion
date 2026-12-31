import { expect, it } from 'vitest';

import type { GateCoordinate, SelectionContribution, SlotWalk } from '../../../../graph/types/selection';
import { createWalkNamer } from '../createWalkNamer';

/** An address below so many levels, where every way asks the condition of each level again, as it does in a nested object. */
const createAddress = (levels: number, ways: number) => {
  const above = (): GateCoordinate[] =>
    Array.from({ length: levels }, (_, occurrence) => ({ occurrence, negated: false }));
  const contributions = Array.from({ length: ways }, () => ({ guards: above() }));
  const walk = {
    ways: contributions.map(() => [{ standing: { root: 0 }, guards: above() }]),
    count: ways,
    order: { read: new Map([[0, 1000]]) },
  };
  return { walk, contributions } as unknown as {
    walk: SlotWalk;
    contributions: readonly SelectionContribution[];
  };
};

it('asks a condition once for a walk, however many ways lie below it', () => {
  for (const levels of [8, 32, 128])
    for (const ways of [1, 2, 4]) {
      const asked: number[] = [];
      const ask = createWalkNamer(createAddress(levels, ways));
      ask(({ occurrence }) => asked.push(occurrence) > 0, () => undefined);
      expect(asked).toHaveLength(levels);
    }
});

it('tells the answers apart by the side that a way asks for, and gives the walk the ones it was named by', () => {
  const yes = [{ occurrence: 1, negated: false }];
  const no = [{ occurrence: 1, negated: true }];
  const both = [{ occurrence: 1, negated: true }, { occurrence: 2, negated: false }];
  const ask = createWalkNamer({
    walk: { ways: [[{ guards: no }], [{ guards: both }]], count: 2, order: { read: new Map() } },
    contributions: [{ guards: yes }, { guards: [] }],
  } as unknown as ReturnType<typeof createAddress>);
  const names = new Set<string>();
  for (const one of [true, false])
    for (const two of [true, false]) {
      const asked: GateCoordinate[] = [];
      const { name, areHeld } = ask(
        (guard) => (asked.push(guard), (guard.occurrence === 1 ? one : two) !== guard.negated),
        () => undefined,
      );
      expect([yes, no, both].map(areHeld)).toEqual([one, !one, !one && two]);
      expect(asked).toHaveLength(3);
      names.add(name);
    }
  expect(names.size).toBe(4);
});

it('names every walk that nothing applies to alike, and asks each contribution from the innermost condition to the first refused one', () => {
  for (const levels of [8, 32, 128]) {
    const names = new Set<string>();
    for (let refused = 0; refused < levels; refused++) {
      let asked = 0;
      const ask = createWalkNamer(createAddress(levels, 2));
      const { name, appliedPositions } = ask(({ occurrence }) => (asked++, occurrence !== refused), () => undefined);
      expect(appliedPositions).toEqual([]);
      expect(asked).toBe(levels - refused);
      names.add(name);
    }
    expect(names.size).toBe(1);
  }
});
