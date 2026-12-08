import type { ReplayScene } from './types';

/**
 * Supply formulas that consume the projected source and an earlier copied formula result.
 * @returns Two authored replay scenes that expose those model values to compiled expressions
 */
export function readFormulaModelValueScenes(): readonly [string, ReplayScene][] {
  return [
    ['an authored formula reads its compound input', {
      schema: { type: 'object', properties: {
        box: { type: 'object', properties: { n: { type: 'number' } } },
        result: { type: 'number', controls: { derived: '@.measure(../box)' } },
      } },
      value: { box: { n: 3 } },
      context: { measure: (data: { n: number }) => data.n },
    }],
    ['an authored formula reads a held result', {
      schema: { type: 'object', properties: {
        outside: { type: 'number' },
        payload: { type: 'object', properties: {
          number: { type: 'number' },
          absent: { type: 'string', options: { omitEmpty: true } },
        } },
        result: { type: 'object', options: { terminal: true }, controls: {
          derived: '@.preserve((./ ?? undefined), (../payload))',
        } },
      } },
      value: { outside: 0, payload: { number: 1 }, result: { number: 1 } },
      context: {
        preserve: (held?: { number: number }, data?: { number: number }) =>
          ({ number: held?.number ?? data?.number }),
      },
      observeHeldFormulas: true,
      operations: [
        { kind: 'write', path: '/outside', value: 1 },
        { kind: 'write', path: '/payload/absent', value: '' },
        { kind: 'write', path: '/payload/number', value: 3 },
      ],
    }],
  ];
}
