import type { ProbeForm } from '../../../../../__tests__/differential-probe/types';

/** Two solutions are stable, and each Solve must choose the canonical one. */
export const mutuallyGating: ProbeForm = {
  name: 'two stable answers and an unrelated write',
  schema: {
    type: 'object',
    properties: {
      a: { type: 'number', controls: { active: '../b !== 1' } },
      b: { type: 'number', controls: { active: '../a !== 1' } },
      other: { type: 'number' },
    },
  },
  data: { a: 1, b: 1, other: 0 },
  operations: [
    { path: '/other', value: 9 },
    {
      kind: 'batch',
      writes: [
        { path: '', value: { a: 0, b: 1, other: 0 } },
        { path: '', value: { a: 1, b: 1, other: 0 } },
      ],
    },
  ],
};
