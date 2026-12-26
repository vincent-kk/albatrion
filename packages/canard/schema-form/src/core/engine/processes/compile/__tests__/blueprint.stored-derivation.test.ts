import { expect, it } from 'vitest';

import { blueprint } from '../compile';

it('applies the same fragment, fields and virtual bindings to split and opaque children', () => {
  const string = { type: 'string' };
  const schema = {
    type: 'object',
    properties: {
      fragment: string,
      addressed: string,
      pairMember: string,
      directMember: string,
      visible: string,
    },
    controls: {
      fields: [
        { targets: ['addressed'], controls: { derived: '"addressed"' } },
        { targets: ['pair'], controls: { derived: '["pair"]' } },
      ],
    },
    allOf: [
      {
        controls: { active: false, derived: '"fragment"' },
        properties: { fragment: string },
      },
    ],
  };
  const virtual = {
    pair: { fields: ['pairMember'] },
    direct: { fields: ['directMember'], controls: { derived: '["direct"]' } },
  };
  const split = blueprint({ ...schema, options: { virtual } });
  const terminal = blueprint({
    type: 'object',
    options: { terminal: true },
    properties: { payload: { ...schema, options: { virtual } } },
  });
  expect(split.expressions.map(({ schemaPath }) => schemaPath)).toEqual([
    '#/controls/fields/0/controls/derived',
    '#/controls/fields/1/controls/derived',
    '#/allOf/0/controls/derived',
    '#/options/virtual/direct/controls/derived',
  ]);
  const layout = terminal.root.readOpaqueSourceLayout?.().child('payload');
  expect(layout).toBeDefined();
  for (const name of ['fragment', 'addressed', 'pairMember', 'directMember'])
    expect(layout?.child(name)?.isDerived, name).toBe(true);
  expect(layout?.child('visible')?.isDerived).toBe(false);
  expect(layout?.child('pair')).toBeUndefined();
});
