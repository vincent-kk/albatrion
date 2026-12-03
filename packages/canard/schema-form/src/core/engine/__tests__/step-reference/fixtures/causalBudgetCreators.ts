import type { Schema } from '../types';
import type { CausalBudgetForm } from './observeCausalBudget';

/**
 * Alternate writes between two declarations, optionally leaving positions below an address.
 * @param gaps - Whether the first write to a new array allocates an unaddressed position.
 * @returns A settlement initiated by one caller-owned item.
 */
export function pairedBudgetArrays(gaps: boolean): CausalBudgetForm {
  const array = (target: string, offset: number): Schema => ({
    type: 'array',
    items: {
      type: 'number',
      controls: {
        injectTo: (value: unknown) =>
          typeof value === 'number'
            ? {
                ['../../' + target + '/' + (2 * value + offset)]:
                  2 * value + offset,
                ['../../' + target + '/' + (2 * value + offset + 1)]:
                  2 * value + offset + 1,
              }
            : {},
      },
    },
  });
  return {
    name: gaps ? 'gapped arrays' : 'contiguous arrays',
    schema: {
      type: 'object',
      properties: { a: array('b', gaps ? 1 : 0), b: array('a', 1) },
    },
    data: { a: [], b: [] },
    write: { kind: 'push', path: '/a', value: 0 },
    maxLayers: 13,
  };
}

/** Each Solve adds a row when the last row writes the length source. */
export const computedBudgetRows: CausalBudgetForm = {
  name: 'rows computed from a rule write',
  schema: {
    type: 'object',
    properties: {
      n: { type: 'number' },
      rows: {
        type: 'array',
        controls: { derived: 'Array.from({length: ../n ?? 1}, (_, i) => i)' },
        items: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) =>
              typeof value === 'number' ? { '../../n': value + 2 } : {},
          },
        },
      },
    },
  },
  data: {},
  maxLayers: 66,
};

/** A demand must reach its next owner through an ordinary object child. */
export const nestedBudgetDemand: CausalBudgetForm = {
  name: 'recursive demand under an ordinary holder',
  schema: {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: {
          inner: {
            type: 'object',
            properties: {
              next: { $ref: '#/$defs/node', controls: { active: true } },
            },
          },
        },
      },
    },
  },
  data: {},
  maxLayers: 66,
};

/** One seed lifetime starts a bounded 511-action cascade in consecutive operations. */
export const resetBudgetRows: CausalBudgetForm = {
  name: 'successive 511-handler cascades',
  schema: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) => {
              if (typeof value !== 'number') return {};
              const index = value % 1000;
              const base = value - index;
              const left = index * 2 + 1;
              return index < 255
                ? {
                    ['../' + left]: base + left,
                    ['../' + (left + 1)]: base + left + 1,
                  }
                : {};
            },
          },
        },
      },
    },
  },
  data: { rows: [] },
  write: { kind: 'push', path: '/rows', value: 0 },
  maxLayers: 12,
};

/**
 * Write empty rows while the original row's child fires in the same round.
 * @param length - Number of empty objects written to the list.
 * @returns A form with one initial row and a write that grows the list.
 */
export function writtenEmptyBudgetRows(length: number): CausalBudgetForm {
  return {
    name: length + ' written empty rows',
    schema: {
      type: 'object',
      properties: {
        mode: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) =>
              typeof value === 'number' && value > 1
                ? {
                    '../rows': Array.from({ length: value }, () => ({})),
                  }
                : {},
          },
        },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              marker: { type: 'number' },
              trigger: {
                type: 'number',
                controls: {
                  derived: '../../../mode',
                  injectTo: (value: unknown) => ({ '../marker': value }),
                },
              },
            },
          },
        },
      },
    },
    data: { mode: 1, rows: [{}] },
    write: { path: '/mode', value: length },
    maxLayers: 5,
  };
}
