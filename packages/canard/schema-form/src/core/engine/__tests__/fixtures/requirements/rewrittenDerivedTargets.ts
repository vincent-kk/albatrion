import type { RequirementEntry } from './types';

/**
 * Family 15 of the settlement requirement sheet: a `derived` rule whose target another rule's write changed acts
 * again, so its target ends with the rule's value, as a fresh load of the final sources gives it.
 */
export const rewrittenDerivedTargetEntries: readonly RequirementEntry[] = [
  {
    line: 'pass attack P5',
    scene: {
      id: 'requirements/derived-parent-overwrites-a-derived-child',
      origin:
        'attack on the consistent-pass model P5: a derived object overwrites the value of a derived child whose own inputs are unchanged',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'string' },
          y: { type: 'number' },
          p1: {
            type: 'object',
            properties: { a: { type: 'string' }, b: { type: 'string' } },
          },
          p2: {
            type: 'object',
            properties: { a: { type: 'string' }, b: { type: 'string' } },
          },
          o: {
            type: 'object',
            controls: { derived: '../y === 1 ? ../p1 : ../p2' },
            properties: {
              a: { type: 'string', controls: { derived: '../../x' } },
              b: { type: 'string' },
            },
          },
        },
      },
      load: {
        x: 'CHILD',
        y: 1,
        p1: { a: 'P1', b: 'B1' },
        p2: { a: 'P2', b: 'B2' },
      },
      steps: [{ note: 'loaded' }, { set: '/y', value: 2 }],
      probes: ['value /o'],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: {
        'loaded: value /o': { a: 'CHILD', b: 'B1' },
        'value /o': { a: 'CHILD', b: 'B2' },
      },
    },
  },
];
