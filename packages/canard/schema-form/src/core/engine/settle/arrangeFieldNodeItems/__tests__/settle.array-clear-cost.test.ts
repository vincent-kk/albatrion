import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchClear, dispatchMount } from '../../../write';
import { countOperationVisits } from '../../__tests__/fixtures/countOperationVisits';
import { SettlementRecord } from '../../publish/utils/record/SettlementRecord';

/**
 * Count source removals and publication work during the public clear.
 * @param count - Number of live items to clear
 * @returns Actual edits and visits made by the operation
 */
const measure = (count: number) => {
  const { root, runtime } = createDispatchTree({
    type: 'array',
    items: { type: 'number' },
  });
  dispatchMount(
    root,
    Array.from({ length: count }, (_, index) => index),
  );
  const record = runtime.settlementState;
  if (!(record instanceof SettlementRecord))
    throw Error('Expected mounted source storage');
  const remove = vi.spyOn(record.state.sources, 'delete');
  const install = vi.spyOn(record.state.sources, 'set');
  try {
    const visits = countOperationVisits(() => dispatchClear(root));
    expect(root.__value__).toEqual([]);
    return {
      ...visits,
      removedSources: remove.mock.calls.length,
      installedSources: install.mock.calls.length,
    };
  } finally {
    remove.mockRestore();
    install.mockRestore();
  }
};

// filid:contract settle-array-clear-cost
it('clears each source for retired array items and publishes only the remaining host', () => {
  for (const count of [1_000, 8_000])
    expect(measure(count)).toEqual({
      sourceReads: 1,
      recordVisits: 1,
      removedSources: count,
      installedSources: 1,
    });
}, 120_000);
