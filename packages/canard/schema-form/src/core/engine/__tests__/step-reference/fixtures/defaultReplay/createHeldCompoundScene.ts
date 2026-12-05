import type { ReplayScene } from './types';

/**
 * Keep a self-reading terminal formula in a completed component across edits.
 * @param opaque - Supply a shared Date to both the input branch and held output
 * @returns Unrelated and masked writes, followed by a changed published argument.
 */
export function createHeldCompoundScene(opaque: boolean): ReplayScene {
  const date = opaque ? new Date('2024-01-01') : undefined;
  return {
    schema: {
      type: 'object',
      properties: {
        outside: { type: 'number' },
        payload: { type: 'object', properties: {
          number: { type: 'number' },
          absent: { type: 'string', options: { omitEmpty: true } },
        } },
        result: {
          type: 'object',
          options: { terminal: true },
          controls: { derived: '((held, data) => ({ number: held?.number ?? data.number, date: data.date }))((./ ?? undefined), ../payload)' },
        },
      },
    },
    value: { outside: 0, payload: { number: 1, date }, result: { number: 1, date } },
    observeHeldFormulas: true,
    operations: [
      { kind: 'write', path: '/outside', value: 1 },
      { kind: 'write', path: '/payload/absent', value: '' },
      { kind: 'write', path: '/payload/number', value: 3 },
    ],
  };
}
