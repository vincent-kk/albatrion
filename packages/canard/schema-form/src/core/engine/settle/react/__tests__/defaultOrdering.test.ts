import { expect, it } from 'vitest';

import type { FieldPath } from '../../types/address';
import type { DefaultPlace } from '../../types/solvedState';
import { selectDefault } from '../utils/defaults/selectDefault';
import { makeReactionView } from './fixtures/makeReactionView';

it('waits for a live default through a latent place without a lifetime', () => {
  const view = makeReactionView({
    defaultPlaces: [makePlace('t', ['t'], 0, 1), makePlace('b', ['b'], 2, 3)],
    latentDefaultPlaces: [{ path: ['s'], slot: 's', isEmpty: true }],
    defaultDependencies: [
      {
        waiting: ['t'],
        waitingSlot: 't',
        prerequisite: ['s'],
        prerequisiteSlot: 's',
      },
      {
        waiting: ['s'],
        waitingSlot: 's',
        prerequisite: ['b'],
        prerequisiteSlot: 'b',
      },
    ],
  });

  expect(
    selectDefault(view, makeReactionView(), new Set(), new Set())?.origin.slot,
  ).toBe('b');
});

it('chooses a parent before a child with an earlier rank', () => {
  const view = makeReactionView({
    defaultPlaces: [
      makePlace('c', ['p', 'c'], 0, 2),
      makePlace('p', ['p'], 5, 1),
    ],
  });

  expect(
    selectDefault(view, makeReactionView(), new Set(), new Set())?.origin.slot,
  ).toBe('p');
});

it('fills an installed array position only within the scope of a load', () => {
  const view = makeReactionView({
    defaultPlaces: [makePlace('i', ['items', 0], 0, 1)],
  });
  const baseline = makeReactionView();
  const installed = new Set(['i']);

  expect(selectDefault(view, baseline, new Set(), installed)).toBeUndefined();
  const write = selectDefault(view, baseline, new Set(), installed, {
    scopes: [['items']],
    anchors: [],
  });
  expect(write?.origin.slot).toBe('i');
});

/**
 * Build an effective default at a chosen bound address and declaration rank.
 * @param slot - Unique working store slot.
 * @param path - Field or array position receiving the default.
 * @param rank - Single-element rank for this ordering witness.
 * @param instance - Lifetime of the live default place.
 * @returns A selectable place with no existing default mark.
 */
function makePlace(
  slot: string,
  path: FieldPath,
  rank: number,
  instance: number,
): DefaultPlace {
  return {
    rule: { instance, declaration: slot, schemaPath: '#' },
    slot,
    path,
    value: slot,
    order: [rank],
    preorder: rank,
    arrayPositions: typeof path.at(-1) === 'number' ? [0] : [],
    isEffective: true,
  };
}
