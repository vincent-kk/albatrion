import { expect, it } from 'vitest';

import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { State } from '../../../../structures/state/types/state';
import { orderHandlerNames } from '../../../prepare/utils/buildGraphInput/orderHandlerNames';
import { readHandlerPlaces } from '../utils/observe/observeHandlers/readHandlerPlaces';

/** One declaration of an object, collected as the `id`-th at a rank. */
const declareNames = (id: number, order: number[], ...names: string[]) =>
  ({
    host: { climbSteps: 0 },
    authored: {
      declaration: {
        id,
        order,
        schema: { properties: Object.fromEntries(names.map((name) => [name, {}])) },
      },
    },
  }) as unknown as ContributionInput;

// Every engine form with a handler and a condition is refused so far, so the rule on fragments is read on the parts.
it('takes the first applied declaration of a name for its place', () => {
  const fragment = declareNames(2, [1, 0], 'f');
  const place = declareNames(3, [1, 1], 'w', 'f');
  const target = declareNames(4, [1, 1], 'y', 'e');
  const owners = [fragment, place, target];
  const template = Array(3).fill({
    key: ['', 'e', 'f'],
    handlerOrder: new Map([[0, orderHandlerNames(owners)!]]),
  });
  const read = (applied: readonly ContributionInput[], local: number) =>
    readHandlerPlaces(
      {
        parent: [-1, 0, 0],
        local: [0, 1, 2],
        contentLocal: [0, 1, 2],
        instanceMap: [[0], [0], [0]],
        selectionAt: [{ occurrence: 0, initial: { selections: applied } }],
        solved: [],
        template,
        contentTemplate: template,
      } as unknown as State,
      local,
    )[0]!;
  const all = owners;
  const without = [place, target];
  expect(read(all, 2)).toBeLessThan(read(all, 1));
  expect(read(without, 2)).toBeGreaterThan(read(without, 1));
});

it('numbers nothing for an object that one declaration describes', () => {
  expect(orderHandlerNames([declareNames(1, [], 'b', 'a')])).toBeUndefined();
});
