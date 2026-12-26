import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';

/** An array item closes the path from p through q and r back to p. */
export const changingReturnEdge: ProbeForm = {
  name: 'discovery installs and removes the return edge of a loop',
  schema: {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      held: { type: 'number', controls: { derived: '10' } },
      p: {
        type: 'number',
        controls: { derived: 'Math.min((../items/0 ?? 0) + 1, 3)' },
      },
      q: { type: 'number', controls: { derived: '../p' } },
      r: { type: 'number', controls: { derived: '../q' } },
      items: {
        type: 'array',
        items: { type: 'number', controls: { derived: '../../r' } },
        controls: { derived: '../open ? [0] : []' },
      },
    },
  },
  data: { open: false, held: 10, p: 0, q: 0, r: 0, items: [] },
  operations: [
    { path: '/open', value: true },
    { path: '/open', value: false },
    { path: '/open', value: true },
    { kind: 'reset', path: '/open' },
  ],
};
