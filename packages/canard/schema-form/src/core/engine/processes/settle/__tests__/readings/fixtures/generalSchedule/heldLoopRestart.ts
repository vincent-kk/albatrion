import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';

/** The first layout holds an existing loop, then an admitted item supplies a new input. */
export const heldLoopRestart: ProbeForm = {
  name: 'discovery supplies an input and restarts a previously held loop',
  schema: {
    type: 'object',
    properties: {
      grow: { type: 'boolean' },
      a: {
        type: 'number',
        controls: {
          derived: 'Math.min((../b ?? 0) + (../items/0/score ?? 0), 2)',
        },
      },
      b: { type: 'number', controls: { derived: '../a ?? 0' } },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: { score: { type: 'number', controls: { derived: '1' } } },
        },
        controls: { derived: '../grow ? [{}] : []' },
      },
    },
  },
  data: { grow: false, a: 1, b: 1, items: [] },
  operations: [{ path: '/grow', value: true }],
};
