import { expect, it } from 'vitest';

import { PreorderContributors } from '../PreorderContributors';
import { PublicationDraft } from '../PublicationDraft';

it('splices a zero-live-width interval between occupied intervals and retires the prior complement', () => {
  const installation = new PublicationDraft();
  for (const instance of [0, 1, 2, 3, 4, 5, 6, 7]) installation.append(instance);
  const installed = installation.finish().order;
  const draft = new PublicationDraft(installed);
  expect(draft.borrow(3, 5)).toBe(true);
  expect(draft.borrow(5, 5)).toBe(true);
  expect(draft.count).toBe(2);
  const priorPreorder = new PreorderContributors<number>();
  priorPreorder.enter();
  priorPreorder.enter();
  priorPreorder.set('dormant', 10, false);
  priorPreorder.finish();
  const preorder = new PreorderContributors(priorPreorder);
  preorder.advanceFrom(1, 1);
  expect([...preorder]).toEqual([['dormant', 10]]);
  expect(draft.borrow(0, 2)).toBe(true);
  draft.append(8);
  expect(draft.borrow(6, 8)).toBe(true);
  const { order, departed } = draft.finish();
  expect(departed).toEqual([2, 5]);
  expect([...order.range()]).toEqual([3, 4, 0, 1, 8, 6, 7]);
  expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((id) => order.position(id)))
    .toEqual([2, 3, undefined, 0, 1, undefined, 5, 6, 4]);
  expect([...installed.range()]).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});
