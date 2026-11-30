import { describe, expect, it } from 'vitest';

import type { FieldPath } from '../../types/address';
import type { DefaultPlace } from '../../types/solvedState';
import { chooseReadyDefault } from '../utils/defaults/chooseReadyDefault';
import { collectInjects } from '../utils/injects/collectInjects';
import { makeInjectionView } from './fixtures/makeInjectionView';
import { makeReactionView } from './fixtures/makeReactionView';

/** Three occurrences of one recursive declaration at equal array positions. */
const paths: readonly FieldPath[] = [
  ['tree', 'next', 'next'],
  ['tree', 'next'],
  ['tree', 'other', 'next'],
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
    const candidates = paths.map(
      (path, index): DefaultPlace => ({
        rule: {
          instance: index + 1,
          declaration: '#/$defs/node/default',
          schemaPath: '#/$defs/node/default',
        },
        slot: path.join('/'),
        path,
        order: [0, 1],
        preorder: 3,
        arrayPositions: [],
        value: 1,
        isEffective: true,
      }),
    );
    for (const order of permute(candidates))
      expect(chooseReadyDefault(order, new Map())?.slot).toBe('tree/next');
  });

  it('fires tied handler occurrences in the same order for every insertion order', () => {
    const base = makeInjectionView(1, [() => undefined]);
    const [attachment] = base.injects;
    const injects = paths.map((_path, index) => ({
      ...attachment,
      rule: { ...attachment.rule, instance: index + 1 },
    }));
    const fields = new Map(
      paths.map((path, index) => [
        index + 1,
        { ...base.fields.get(1)!, instance: index + 1, path },
      ]),
    );
    const firings = permute(injects).map((order) =>
      collectInjects(makeReactionView(), { ...base, fields, injects: order })
        .firings.map(({ instance }) => instance),
    );
    for (const firing of firings) expect(firing).toEqual([2, 1, 3]);
  });
});
