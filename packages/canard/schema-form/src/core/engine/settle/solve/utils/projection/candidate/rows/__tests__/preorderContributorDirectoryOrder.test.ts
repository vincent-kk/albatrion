import { expect, it } from 'vitest';

import { PreorderContributors } from '../PreorderContributors';
import type { KeyDirectory } from '../KeyDirectory';

it('orders keys, winners and claims by sequence when the multi-handle directory iterates in another order', () => {
  const previous = new PreorderContributors<number>();
  previous.enter();
  previous.set('z', 10);
  previous.enter();
  previous.set('a', 20, false);
  previous.enter();
  previous.set('z', 30);
  previous.enter();
  previous.set('a', 40);
  previous.finish();
  const multiple = Reflect.get(previous, '__multiple__') as KeyDirectory<true>;
  expect([...multiple.entries()].map(([key]) => key)).toStrictEqual(['a', 'z']);

  const reordered = new PreorderContributors(previous);
  reordered.advanceFrom(2, 2);
  reordered.advanceFrom(0, 2);
  reordered.finish();

  expect([...reordered.keys()]).toStrictEqual(['z', 'a']);
  expect([...reordered.entries()]).toStrictEqual([['z', 10], ['a', 40]]);
  expect(reordered.readClaims('z').map((claim) => claim.value)).toStrictEqual([30, 10]);
  expect([...reordered.readClaimRange(1, 4)].map(([position, claim]) => [position, claim.value]))
    .toStrictEqual([[1, 40], [2, 10], [3, 20]]);
  expect([...previous.entries()]).toStrictEqual([['z', 30], ['a', 40]]);
});
