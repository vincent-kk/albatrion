import { describe, expect, it, vi } from 'vitest';

import type { OpenAlternative } from '../../../../../../../structures/blueprint';
import type { GateCoordinate, WalkWay } from '../../../../graph/types/selection';
import { walkSlot } from '../walkSlot';

const guard = (occurrence: number): GateCoordinate => ({ occurrence, negated: false });
/** A declaration of the address at a rank. */
const own = (rank: number[], guards: number[] = [], root = -1): WalkWay => ({
  standing: { root, rank, depths: [0], position: 0 },
  guards: guards.map(guard),
});
/** A piece at its place in another one, or the target of a reference without a place. */
const from = (node: number, place?: readonly [number, number], guards: number[] = []): WalkWay => ({
  from: node,
  ...(place && { place }),
  guards: guards.map(guard),
});

interface Setting {
  readonly count?: number;
  readonly applied?: readonly number[];
  readonly open?: readonly number[];
  readonly opens?: readonly (OpenAlternative | undefined)[];
  readonly several?: readonly number[];
}
const walk = (
  ways: readonly (readonly WalkWay[])[],
  { count = ways.length, applied, open = [], opens = [], several = [] }: Setting = {},
) => {
  const holds = vi.fn(({ occurrence }: GateCoordinate) => open.includes(occurrence));
  const { standings, settings, readWithin } = walkSlot(
    { ways, count, opens, bare: new Set(), order: { groups: [], compiledStandings: [], read: new Map() } },
    applied ?? Array.from({ length: count }, (_, node) => node),
    (guards) => guards.every(holds),
    { place: (standing) => standing, isSeveral: (root) => several.includes(root) },
  );
  return {
    authored: [...standings.keys()],
    settings,
    several: [...standings].flatMap(([node, { isSeveral }]) => (isSeveral ? [node] : [])),
    readWithin,
    asked: holds.mock.calls.length,
  };
};

describe('the walk of the open ways of an address', () => {
  /** `A` refers to `D`; a second declaration refers to `D` as well, and a third one stands between them. */
  const ways = (guards: number[] = []) => [
    [own([1, 0])],
    [from(0), from(3, undefined, guards)],
    [own([1, 1])],
    [own([1, 2])],
  ];

  it('stands a declaration at its first open way as it is written and at its last one for settings', () => {
    const { authored, settings, several } = walk(ways());
    expect(authored).toEqual([0, 1, 2, 3]);
    expect(settings).toEqual([0, 2, 1, 3]);
    expect(several).toEqual([1]);
  });

  it('leaves a closed way out, also one from a declaration that does not apply', () => {
    const closed = { authored: [0, 1, 2, 3], settings: [1, 0, 2, 3], several: [] };
    expect(walk(ways([7]))).toMatchObject(closed);
    expect(walk(ways([7]), { open: [7] }).settings).toEqual([0, 2, 1, 3]);
    expect(walk(ways(), { applied: [0, 1, 2] })).toMatchObject({
      authored: [0, 1, 2],
      settings: [1, 0, 2],
      several: [],
    });
  });

  it('leads through what supplies nothing itself', () => {
    const through = [[own([1, 0])], [from(3, [1, 0])], [own([1, 1])], [own([1, 2], [7])]];
    // The piece applies, and the branch that the validator keeps stands around it.
    expect(walk(through, { count: 3, open: [7] })).toMatchObject({
      authored: [0, 2, 1],
      settings: [0, 2, 1],
    });
  });

  it('asks a chain of declarations with two ways each once', () => {
    const size = 24;
    // All but the first two lead only to others: the piece hangs on the last of a chain below the declaration.
    const chain = [
      [own([1, 0])],
      [from(size + 1, [1, 0])],
      ...Array.from({ length: size }, (_, index) =>
        [0, 1].map((at) => from(index === 0 ? 0 : index + 1, [1, at], [7])),
      ),
    ];
    expect(walk(chain, { count: 2, open: [7] }).asked).toBeLessThan(5 * size);
  });

  it('counts the ways of the declaration around as well', () => {
    expect(walk([[own([1, 0], [], 4)], [own([1, 1], [], 5)]], { several: [5] }).several).toEqual([1]);
  });

  it('tells the alternatives around a piece by its open ways alone', () => {
    const alternative: OpenAlternative = { types: ['string'], groups: [], pieces: [] };
    const pieces = [
      [own([1, 0])],
      [from(0, [3, 0])],
      [from(1, [1, 0], [7]), from(0, [1, 0], [8])],
    ];
    const read = (open: number[]) =>
      walk(pieces, { open, opens: [undefined, alternative] }).readWithin(2);
    expect(read([7])).toEqual([alternative]);
    expect(read([8])).toEqual([undefined]);
    expect(read([7, 8])).toEqual([alternative, undefined]);
  });
});
