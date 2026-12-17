import type { Schema, Write } from '../types';

/** The same retained address accepts numeric text under either type. */
export const batchSourceSchema = {
  type: 'object',
  properties: { on: { type: 'boolean' }, k: { type: 'string' } },
  controls: { discriminator: 'k' },
  oneOf: [
    {
      properties: {
        k: { const: 'a' },
        x: { type: 'string', controls: { active: '../on' } },
      },
    },
    {
      properties: {
        k: { const: 'b' },
        x: { type: 'number', controls: { active: '../on' } },
      },
    },
  ],
} as const satisfies Schema;

/** Run each gate history both with and without a write between the two commits. */
export const batchSourceHistories = [
  { title: 'off then on without a write', on: true, writes: false },
  { title: 'off then on with a write', on: true, writes: true },
  { title: 'on then off without a write', on: false, writes: false },
  { title: 'on then off with a write', on: false, writes: true },
] as const;

/**
 * Materialize the same member operations for the single and batched runs.
 * @param on - Whether the string field was live at the initial load.
 * @param writes - Whether to supply new data between the gate commits.
 * @returns Gate changes with the optional write to the current address.
 */
export function batchSourceMembers(on: boolean, writes: boolean): Write[] {
  return [
    { path: '/on', value: !on },
    ...(writes ? [{ path: '', value: { x: '12' }, merge: true as const }] : []),
    { path: '/on', value: on },
  ];
}
