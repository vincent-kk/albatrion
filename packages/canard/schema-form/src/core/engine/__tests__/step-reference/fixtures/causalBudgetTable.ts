import type { Schema } from '../types';

/**
 * Supply a wide table whose cells react independently inside each row.
 * @param reactions - Number of gated cells that fire per supplied row.
 * @returns Schema and input for a table of independently supplied rows.
 */
export function causalBudgetTable(reactions: 0 | 1 | 4): {
  schema: Schema;
  data: unknown;
} {
  const cells = Array.from({ length: reactions }, (_, index) => 'cell' + index);
  return {
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          ...Object.fromEntries(
            cells.map((name, index) => [
              name,
              {
                type: 'number',
                controls: {
                  ...(index === 0 && { active: true }),
                  injectTo: () => ({}),
                },
              },
            ]),
          ),
        },
      },
    },
    data: Array.from({ length: 5000 }, () => ({
      enabled: true,
      ...Object.fromEntries(cells.map((name) => [name, 1])),
    })),
  };
}
