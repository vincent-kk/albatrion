import type { RequirementEntry } from './types';

/**
 * Family 11 of the settlement requirement sheet: the kind rank (`unsetValue` > `derived` > `injectTo` > fill) holds
 * for the whole settlement, also when the lower rule acts later and writes an ancestor of what the higher rule wrote.
 */
export const rankAcrossWaveEntries: readonly RequirementEntry[] = [
  {
    line: 'order attack M9',
    scene: {
      id: 'requirements/later-inject-of-an-ancestor-under-a-derived-leaf',
      origin:
        'attack on the dependency-order model M9: an injectTo that acts after a derived leaf writes the whole object above it',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'string' },
          y: { type: 'number' },
          s: {
            type: 'number',
            controls: {
              derived: '../y',
              injectTo: (value: unknown) =>
                value === 1 ? { '/o': { a: 'LOW', b: 'B' } } : {},
            },
          },
          o: {
            type: 'object',
            properties: {
              a: { type: 'string', controls: { derived: '../../x' } },
              b: { type: 'string' },
            },
          },
        },
      },
      load: { x: 'INIT', y: 0 },
      steps: [{ set: '', value: { x: 'HIGH', y: 1 }, merge: true }],
      probes: ['value /o'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /o': { a: 'HIGH', b: 'B' } },
    },
  },
  {
    line: 'order attack M10',
    scene: {
      id: 'requirements/default-after-an-unset-of-the-same-field',
      origin:
        'attack on the dependency-order model M10: a default selected by a derived value after an unsetValue cleared the field',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          a: { type: 'number' },
          d: { type: 'number', controls: { derived: '../a' } },
          p: { type: 'string', controls: { unsetValue: '../k === true' } },
        },
        allOf: [
          {
            controls: { active: './d === 1' },
            properties: { p: { default: 'WRONG' } },
          },
        ],
      },
      load: { k: true, a: 1, p: 'INIT' },
      steps: [],
      probes: ['value /d', 'value /p'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /d': 1, 'value /p': undefined },
    },
  },
];
