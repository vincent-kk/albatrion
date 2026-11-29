import type { RequirementEntry } from './types';

/**
 * Family 13 of the settlement requirement sheet: array items that share one declaration, where the rule of one item
 * writes an input of the same rule on another item. Each item's rule acts on its own final inputs (frame invariant S2).
 */
export const sharedItemDeclarationEntries: readonly RequirementEntry[] = [
  {
    line: 'pass attack P7',
    scene: {
      id: 'requirements/item-inject-writes-the-input-of-a-sibling-item',
      origin:
        'attack on the consistent-pass model P7: the injectTo of the first item writes the input of the shared derived declaration on the second item',
      schema: {
        type: 'object',
        properties: {
          s: { type: 'number' },
          y: {
            type: ['string', 'null'],
            controls: { derived: '../items/1/out === 1 ? null : undefined' },
          },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                v: { type: 'number' },
                out: {
                  type: 'number',
                  controls: {
                    derived: '../../../s + ../v',
                    injectTo: (value: unknown) =>
                      value === 11 ? { '/items/1/v': 1 } : {},
                  },
                },
              },
            },
          },
        },
      },
      load: {
        s: 0,
        y: 'KEEP',
        items: [
          { v: 10, out: 10 },
          { v: 0, out: 0 },
        ],
      },
      steps: [{ set: '/s', value: 1 }],
      probes: ['value /items', 'value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'value /items': [
          { v: 10, out: 11 },
          { v: 1, out: 2 },
        ],
        'value /y': 'KEEP',
      },
    },
  },
];
