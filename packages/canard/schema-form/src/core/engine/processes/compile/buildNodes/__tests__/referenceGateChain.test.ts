import { expect, it } from 'vitest';

import { blueprint } from '../../compile';

it('shares the holder’s chain once per declaration and extends it only inside a fragment', () => {
  const schema = {
    type: 'object',
    properties: { e: { $ref: '#/$defs/A', controls: { active: '/start' } } },
    $defs: {
      A: { $ref: '#/$defs/B', controls: { active: '/first' } },
      B: {
        type: 'number',
        controls: { active: '/second' },
        allOf: [{ $ref: '#/$defs/C', controls: { active: '/fragment' } }],
      },
      C: { type: 'number', controls: { active: '/third' } },
    },
  };
  const { declarations } = blueprint(schema).root.childEntries[0];
  const chain = ['/start', '/first', '/second'];
  const extended = [...chain, '/fragment', '/third'];
  expect(declarations.map(({ gates }) => gates.map((gate) => gate.condition)))
    .toEqual([chain, chain, chain, extended, extended]);
  for (const { gates } of declarations)
    gates.forEach((gate, index) => expect(gate).toBe(declarations[4].gates[index]));
});
