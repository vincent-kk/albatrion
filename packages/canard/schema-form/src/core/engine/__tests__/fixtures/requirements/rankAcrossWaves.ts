import type { RequirementEntry } from './types';

/** An ancestor injection can invalidate a previously calculated descendant. */
export const rankAcrossWaveEntries: readonly RequirementEntry[] = [
  {
    line: 'layer-rank/later-ancestor-injection-overwrites-derived-leaf',
    scene: {
      id: 'requirements/later-inject-of-an-ancestor-under-a-derived-leaf',
      origin:
        'An inject that acts after a derived leaf writes the whole object above it',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'string' },
          y: { type: 'number' },
          s: {
            type: 'number',
            controls: {
              derived: '../y',
              inject: (value: unknown) =>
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
      decided: { sequential: { 'value /o': { a: 'LOW', b: 'B' } } },
    },
  },
];
