import type { JSONSchema } from '@/schema-form/types';

import type { ArrayEdit } from '../types';

/** Six membership edits cover both fixed slots and the beginning of the tail. */
export const tupleTemplateMoves: {
  name: string;
  operation: ArrayEdit;
  origins: (number | undefined)[];
  values: unknown[];
}[] = [
  {
    name: 'insertion at the first prefix position',
    operation: { kind: 'insert', path: '', index: 0, value: '80' },
    origins: [undefined, 0, 1, 2, 3],
    values: ['80', 11, '21', '31', '41'],
  },
  {
    name: 'insertion at the second prefix position',
    operation: { kind: 'insert', path: '', index: 1, value: '80' },
    origins: [0, undefined, 1, 2, 3],
    values: ['11', 80, '21', '31', '41'],
  },
  {
    name: 'insertion at the start of the tail',
    operation: { kind: 'insert', path: '', index: 2, value: '80' },
    origins: [0, 1, undefined, 2, 3],
    values: ['11', 21, '80', '31', '41'],
  },
  {
    name: 'removal at the first prefix position',
    operation: { kind: 'remove', path: '', index: 0 },
    origins: [1, 2, 3],
    values: ['21', 31, '41'],
  },
  {
    name: 'removal at the second prefix position',
    operation: { kind: 'remove', path: '', index: 1 },
    origins: [0, 2, 3],
    values: ['11', 31, '41'],
  },
  {
    name: 'removal at the start of the tail',
    operation: { kind: 'remove', path: '', index: 2 },
    origins: [0, 1, 3],
    values: ['11', 21, '41'],
  },
];

/** Loaded and then explicitly overwritten values make load-value moves observable. */
export const tupleMoveData = {
  initial: ['10', '20', 30, 40],
  changed: ['11', '21', 31, 41],
};

/** Each template's derivation reveals which inputs are reconsidered after an edit. */
export const tupleMoveSchema = {
  type: 'array',
  prefixItems: [
    {
      type: 'string',
      controls: { derived: '@.first()', resetInteraction: true },
    },
    {
      type: 'number',
      controls: { derived: '@.second()', resetInteraction: true },
    },
  ],
  items: {
    type: 'string',
    controls: { derived: '@.tail()', resetInteraction: true },
  },
} satisfies JSONSchema;

/**
 * Identify the template owning one position.
 * @param position - Index within the tuple.
 * @returns One of the two fixed templates or the homogeneous tail.
 */
export function tupleMoveTemplate(
  position: number,
): 'first' | 'second' | 'tail' {
  return position === 0 ? 'first' : position === 1 ? 'second' : 'tail';
}
