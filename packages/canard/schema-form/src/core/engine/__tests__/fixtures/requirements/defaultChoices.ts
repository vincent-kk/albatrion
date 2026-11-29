import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/**
 * Family 2 of the settlement requirement sheet: which default a field takes when the selection that gives it depends
 * on another fill or on a derived value of the same settlement (frame invariant S1).
 */
export const defaultChoiceEntries: readonly RequirementEntry[] = [
  {
    line: 'fill',
    scene: findCatalogScene('fills/default-chosen-by-a-filled-default'),
  },
  {
    line: 'C1 load',
    scene: findCatalogScene(
      'settlement/root-gate-reads-value-derived-in-same-pass',
    ),
  },
  {
    line: 'M3',
    scene: {
      id: 'requirements/ancestor-default-before-descendant-default',
      origin:
        'second design evaluation M3 (scene PARENT): a descendant default fills before the ancestor default a filled gate selects',
      schema: {
        type: 'object',
        properties: {
          g: { type: 'string', default: 'on' },
          o: {
            type: 'object',
            properties: {
              a: { type: 'string', default: 'C' },
              b: { type: 'string' },
            },
          },
        },
        allOf: [
          {
            controls: { active: "./g === 'on'" },
            properties: { o: { default: { a: 'P', b: 'Q' } } },
          },
        ],
      },
      load: {},
      steps: [],
      probes: ['value /g', 'value /o'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /g': 'on', 'value /o': { a: 'P', b: 'Q' } },
    },
  },
];
