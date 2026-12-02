import type { JSONSchema } from '@/schema-form/types';

/** Opaque payloads whose authored child schemas would otherwise calculate values. */
export const terminalContainers = [
  {
    name: 'object',
    field: {
      type: 'object',
      options: { terminal: true },
      properties: {
        retained: { type: 'number' },
        defaulted: { type: 'number', default: 90 },
      },
    },
    child: 'retained',
    initial: { retained: '2', extra: [], discarded: 'before' },
    replacement: { retained: '3', extra: {} },
    merged: { retained: '3', extra: {}, discarded: 'before' },
    supplied: { retained: undefined },
  },
  {
    name: 'array',
    field: {
      type: 'array',
      options: { terminal: true },
      prefixItems: [
        { type: 'number', default: 90 },
        { type: 'number', default: 91 },
      ],
      items: { type: 'number', default: 92 },
    },
    child: '0',
    initial: ['2'],
    replacement: ['3', {}],
    merged: ['3', {}],
    supplied: ['2', undefined],
  },
] satisfies {
  name: string;
  field: JSONSchema;
  child: string;
  initial: unknown;
  replacement: unknown;
  merged: unknown;
  supplied: unknown;
}[];

/**
 * Build an enclosing object with a handler aimed into the terminal value.
 * @param field - Schema of the terminal field.
 * @param child - One name or index authored beneath it.
 * @returns Root schema with one valid entry preceding the refused entry.
 */
export function terminalWriteForm(
  field: JSONSchema,
  child: string,
): JSONSchema {
  return {
    type: 'object',
    properties: {
      field,
      sibling: { type: 'number' },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true
              ? [
                  ['/sibling', 5],
                  ['/field/' + child, 42],
                ]
              : undefined,
        },
      },
    },
  };
}
