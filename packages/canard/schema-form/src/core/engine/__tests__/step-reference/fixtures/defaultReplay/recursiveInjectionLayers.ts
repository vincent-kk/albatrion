import type { ReplayScene } from './types';

  const properties = Object.fromEntries(
    Array.from({ length: 69 }, (_, index) => [
      'p' + index,
      {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            index < 68 && value === 1 ? { ['/p' + (index + 1)]: 1 } : undefined,
        },
      },
    ]),
  );
  const schema: ReplayScene['schema'] = {
    type: 'object',
    $defs: {
      link: {
        type: 'object',
        properties: {
          depth: { type: 'number' },
          next: {
            $ref: '#/$defs/link',
            controls: { active: '../depth > 0' },
          },
        },
      },
    },
    properties: { ...properties, head: { $ref: '#/$defs/link' } },
  };

/** A supplied recursive branch survives repeated independent injection layers. */
export const recursiveInjectionLayers: ReplayScene = {
  schema,
  value: { head: { depth: 1, next: { depth: 1 } } },
  operations: [{ kind: 'write', path: '/p0', value: 1 }],
};
