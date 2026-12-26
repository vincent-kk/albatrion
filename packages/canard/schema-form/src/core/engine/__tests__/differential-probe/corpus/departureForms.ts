import type { ProbeForm } from '../types';

/**
 * Exercise retained sources where a field leaves alone or together with its containing object.
 * @returns Forms that declare the leaving fields directly and in fragments.
 */
export function departureForms(): ProbeForm[] {
  const string = { type: 'string' };
  const boolean = { type: 'boolean' };
  const gated = {
    ...string,
    controls: { active: '../../fieldOpen === true' },
  };
  const scopes = ['field', 'fragment'];
  const histories = scopes.flatMap((scope) => [
    { scope, gate: '/open', name: 'shared-departure-' + scope },
    { scope, gate: '/fieldOpen', name: 'individual-departure-' + scope },
  ]);
  return histories.map(({ scope, gate, name }) => ({
    name,
    schema: {
      type: 'object',
      properties: {
        open: boolean,
        fieldOpen: boolean,
        reveal: boolean,
        group: {
          type: 'object',
          controls: {
            ...(gate === '/open' && { active: '../open === true' }),
          },
          properties: {
            keep: { ...string, controls: { active: '../../reveal === true' } },
            ...(scope === 'field' && { first: gated, second: gated }),
          },
          ...(scope === 'fragment' && {
            allOf: [
              { properties: { first: gated } },
              { properties: { second: gated } },
            ],
          }),
        },
      },
    },
    data: {
      open: true,
      fieldOpen: true,
      reveal: true,
      group: { first: 'first', second: 'second', keep: 'kept' },
    },
    operations: [
      { path: '/reveal', value: false },
      { path: gate, value: false },
      { path: gate, value: true },
      { path: '/reveal', value: true },
    ],
  }));
}
