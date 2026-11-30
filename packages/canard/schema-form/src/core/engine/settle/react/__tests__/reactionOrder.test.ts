import { describe, expect, it } from 'vitest';

import type { FieldPath } from '../../types/address';
import type { DefaultPlace } from '../../types/solvedState';
import { chooseReadyDefault } from '../utils/defaults/chooseReadyDefault';
import { collectInjects } from '../utils/injects/collectInjects';
import { makeInjectionView } from './fixtures/makeInjectionView';
import { makeReactionView } from './fixtures/makeReactionView';

/**
 * Three occurrences of one recursive declaration at equal array positions, with their layout
 * ranks: `tree` declares `other` before `next`, so `/tree/other/next` precedes `/tree/next/next`.
 */
const occurrences: readonly { path: FieldPath; rank: readonly number[] }[] = [
  { path: ['tree', 'next', 'next'], rank: [0, 1, 1] },
  { path: ['tree', 'next'], rank: [0, 1] },
  { path: ['tree', 'other', 'next'], rank: [0, 0, 1] },
];

/**
 * List every ordering of a short list.
 * @param items - At most a few entries.
 * @returns Each permutation once.
 */
const permute = <Item>(items: readonly Item[]): Item[][] =>
  items.length <= 1
    ? [items.slice()]
    : items.flatMap((item, index) =>
        permute([...items.slice(0, index), ...items.slice(index + 1)]).map(
          (rest) => [item, ...rest],
        ),
      );

// filid:contract react-order
describe('reaction order does not depend on insertion', () => {
  it('chooses the same default for every insertion order of tied candidates', () => {
    const candidates = occurrences.map(
      ({ path, rank }, index): DefaultPlace & { rank: readonly number[] } => ({
        rule: {
          instance: index + 1,
          declaration: '#/$defs/node/default',
          schemaPath: '#/$defs/node/default',
        },
        slot: path.join('/'),
        path,
        rank,
        order: [0, 1],
        preorder: 3,
        arrayPositions: [],
        value: 1,
        isEffective: true,
      }),
    );
    for (const order of permute(candidates))
      expect(chooseReadyDefault(order, new Map())?.slot).toBe(
        'tree/other/next',
      );
  });

  it('fires tied handler occurrences in the same order for every insertion order', () => {
    const base = makeInjectionView(1, [() => undefined]);
    const [attachment] = base.injects;
    const injects = occurrences.map((_occurrence, index) => ({
      ...attachment,
      rule: { ...attachment.rule, instance: index + 1 },
    }));
    const fields = new Map(
      occurrences.map(({ path, rank }, index) => [
        index + 1,
        { ...base.fields.get(1)!, instance: index + 1, path, rank },
      ]),
    );
    const firings = permute(injects).map((order) =>
      collectInjects(makeReactionView(), {
        ...base,
        fields,
        injects: order,
      }).firings.map(({ instance }) => instance),
    );
    for (const firing of firings) expect(firing).toEqual([3, 2, 1]);
  });
});
