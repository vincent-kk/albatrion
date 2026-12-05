import type { JSONSchema } from '@/schema-form/types';

/** Notes in both item templates follow the current first row's flag. */
const gatedRow = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    note: { type: 'string', controls: { active: '../../0/on === true' } },
  },
} satisfies JSONSchema;

/** A distinct fixed template followed by a homogeneous tail, each with the same gate. */
export const tupleWithTemplatedTail = {
  schema: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        prefixItems: [{ ...gatedRow }],
        items: gatedRow,
      },
    },
  } satisfies JSONSchema,
  initial: {
    rows: [
      { on: true, note: 'n0' },
      { on: false, note: 'n1' },
      { on: true, note: 'n2' },
    ],
  },
};
