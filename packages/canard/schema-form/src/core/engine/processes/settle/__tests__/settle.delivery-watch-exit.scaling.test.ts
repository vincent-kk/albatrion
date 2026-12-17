import { afterEach, describe, expect, it, vi } from 'vitest';

import { compareWatchExitDeliveries } from './fixtures/compareWatchExitDeliveries';
import { watchDeliveries, unrelated } from './fixtures/settle.delivery-watch-exit.setup';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-delivery-watch-exit
describe('L2 (c) EVENT-064 exits look up the watch index', () => {

  it('re-reads on exit only the dependent watchers, whether 10 or 1,000 others exist', () => {
    const scene = (count: number) =>
      compareWatchExitDeliveries(
        {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            anchor: { type: 'number' },
            g: { type: 'number', controls: { active: '../flag' } },
            wg: { type: 'number', controls: { watch: ['../g'] } },
            ...unrelated(count),
          },
        },
        { flag: true, anchor: 0, g: 1 },
        [{ path: '/flag', value: false }],
      )[0];
    for (const count of [10, 1_000]) {
      const observation = scene(count);
      expect(observation.reread).toEqual(['/wg']);
      expect(watchDeliveries(observation)).toEqual(['/wg']);
    }
  });
});
