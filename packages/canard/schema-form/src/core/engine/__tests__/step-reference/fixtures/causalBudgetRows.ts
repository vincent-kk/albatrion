import type { Schema } from '../types';

/**
 * Use a single item handler that can spawn more instances of its own declaration.
 * @param branches - Number of new rows the handler writes during its firing.
 * @returns Schema whose numeric row values encode their relative positions.
 */
export function causalBudgetRows(branches: 0 | 1 | 2): Schema {
  return {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) => {
              if (typeof value !== 'number') return {};
              return Object.fromEntries(
                Array.from({ length: branches }, (_, index) => {
                  const row = branches * value + index + 1;
                  return ['../' + row, row];
                }),
              );
            },
          },
        },
      },
    },
  };
}
