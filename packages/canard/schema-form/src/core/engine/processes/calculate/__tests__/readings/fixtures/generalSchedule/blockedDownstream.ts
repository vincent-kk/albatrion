import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';

/** The last complete loop sweep leaves a=b=1, while the downstream gate is blocked. */
export const blockedDownstream = {
  name: 'exhaustion blocks a gate reading the restored value',
  schema: {
    type: 'object',
    properties: {
      t: { type: 'boolean' },
      a: {
        type: 'number',
        controls: { derived: '../t ? (../b === 1 ? 0 : 1) : ../b' },
      },
      b: { type: 'number', controls: { derived: '../a' } },
      g: { type: 'number', controls: { active: '../a === 1' } },
    },
  },
  data: { t: false, a: 1, b: 1, g: 7 },
  operations: [{ path: '/t', value: true }],
} satisfies ProbeForm;
