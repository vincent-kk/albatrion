import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';

/** An unrelated extent discovers a layout after a scalar loop reads its held inputs. */
export const heldLoopDiscovery: ProbeForm = {
  name: 'held loop beside an independently discovered extent',
  schema: {
    type: 'object',
    properties: {
      grow: { type: 'boolean' },
      limit: { type: 'number' },
      a: {
        type: 'number',
        controls: { derived: 'Math.min((../b ?? 0) + 1, ../limit)' },
      },
      b: { type: 'number', controls: { derived: '../a ?? 0' } },
      items: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '../grow ? [7] : []' },
      },
    },
  },
  data: { grow: false, limit: 1, a: 1, b: 1, items: [] },
  operations: [
    { path: '/grow', value: true },
    { path: '/limit', value: 2 },
    { path: '/grow', value: false },
  ],
};
