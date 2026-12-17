import type { Schema } from '../types';

/**
 * Author one recursive template with own admission controls or one shared fields gate.
 * @param names - Property names of each recursive branch.
 * @param gate - Whether each branch charges its own declaration or the shared gate.
 * @param depth - Optional number of levels admitted by the decreasing local level.
 * @returns Schema whose empty input leaves all recursive places to its declarations.
 */
export function causalBudgetTree(
  names: readonly string[],
  gate: 'own' | 'fields',
  depth?: number,
): Schema {
  const node = { $ref: '#/$defs/node' };
  return {
    $defs: {
      node: {
        type: 'object',
        properties: {
          ...(depth !== undefined && {
            level: { type: 'number', controls: { derived: '../../level - 1' } },
          }),
          ...Object.fromEntries(
            names.map((name) => [
              name,
              gate === 'own'
                ? {
                    ...node,
                    controls: {
                      active: depth === undefined ? true : '../level > 0',
                    },
                  }
                : node,
            ]),
          ),
        },
        ...(gate === 'fields' && {
          controls: {
            fields: [
              {
                targets: names,
                controls: {
                  active: depth === undefined ? true : './level > 0',
                },
              },
            ],
          },
        }),
      },
    },
    ...node,
    ...(depth !== undefined && {
      allOf: [
        { properties: { level: { controls: { derived: String(depth) } } } },
      ],
    }),
  };
}
