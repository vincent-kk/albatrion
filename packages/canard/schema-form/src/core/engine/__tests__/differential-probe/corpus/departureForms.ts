import type { ProbeForm } from '../types';

/**
 * Exercise exit policies where a field and its containing object leave together.
 * @returns Forms that apply both clearing and replacement at each declaration scope.
 */
export function departureForms(): ProbeForm[] {
  const string = { type: 'string' };
  const boolean = { type: 'boolean' };
  const replace = { inactiveValue: 'replacement' };
  const clear = { unsetOnInactive: true };
  const active = { active: '../../fieldOpen === true' };
  const gated = { ...string, controls: active };
  const scopes = ['field', 'parent-fields', 'fragment'];
  const histories = scopes.flatMap((scope) => [
    { scope, gate: '/open', name: 'departure-policies-' + scope },
    {
      scope,
      gate: '/fieldOpen',
      name: 'individual-departure-policies-' + scope,
    },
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
            ...(scope === 'parent-fields' && {
              fields: [
                { targets: ['replace'], controls: replace },
                { targets: ['clear'], controls: clear },
              ],
            }),
          },
          properties: {
            keep: { ...string, controls: { active: '../../reveal === true' } },
            ...(scope === 'field' && {
              replace: { ...string, controls: { ...active, ...replace } },
              clear: { ...string, controls: { ...active, ...clear } },
            }),
            ...(scope === 'parent-fields' && {
              replace: gated,
              clear: gated,
            }),
          },
          ...(scope === 'fragment' && {
            allOf: [
              { controls: replace, properties: { replace: gated } },
              { controls: clear, properties: { clear: gated } },
            ],
          }),
        },
      },
    },
    data: {
      open: true,
      fieldOpen: true,
      reveal: true,
      group: { replace: 'original', clear: 'remove me', keep: 'kept' },
    },
    operations: [
      { path: '/reveal', value: false },
      { path: gate, value: false },
      { path: gate, value: true },
      { path: '/reveal', value: true },
    ],
  }));
}
