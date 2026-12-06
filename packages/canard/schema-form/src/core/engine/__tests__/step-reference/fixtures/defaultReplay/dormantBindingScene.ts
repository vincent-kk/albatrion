import type { ReplayScene } from './types';

/** Multiple typed routes return to the same dormant pointer after activation. */
export const dormantBindingScene: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            show: { type: 'boolean' },
            spare: { type: 'number' },
            parked: { type: 'number', controls: { active: '../show === true' } },
          },
          allOf: [{
            controls: { active: './show === true' },
            properties: { alternate: { type: 'string' } },
          }],
        },
      },
    },
  },
  value: { rows: Array.from({ length: 8 }, (_, index) => ({ show: true, spare: index, parked: index, alternate: 'kept' })) },
  operations: [
    ...Array.from({ length: 8 }, (_, index) => ({
      kind: 'write' as const, path: `/rows/${index}/show`, value: false,
    })),
    { kind: 'write', path: '/rows/4/spare', value: 11 },
    { kind: 'write', path: '/rows/0/show', value: true },
    { kind: 'write', path: '/rows/7/spare', value: 12 },
    { kind: 'write', path: '/rows/0/show', value: false },
    { kind: 'write', path: '/rows/4/spare', value: 13 },
  ],
};
