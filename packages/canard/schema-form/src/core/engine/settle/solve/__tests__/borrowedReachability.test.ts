import { expect, it } from 'vitest';

import { collectExpiredReferences } from './fixtures/collectExpiredReferences';
import { runBorrowedReachability } from './fixtures/runBorrowedReachability';

it.each([false, true])('releases the predecessor reading graph (partial %s)', async (partial) => {
  const retained = runBorrowedReachability(partial);
  const reachable = await collectExpiredReferences(retained.snapshots);
  console.info('BORROWED_REACHABILITY', JSON.stringify({ partial, reachable }));
  expect(retained.selected.fields.size).toBeGreaterThan(0);
  expect(reachable).toEqual([[false, false, false], [false, false, false], [false, false, false]]);
});
