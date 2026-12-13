import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { expect, it } from 'vitest';

import { blueprint } from '../blueprint';
import { getFeatureNodeIndex } from '../utils/features/getFeatureNodeIndex';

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
  const targets = readRetiredObservation(getFeatureNodeIndex(split), 'getDerivedChildren')(split.root);
  const layout = terminal.root.readOpaqueSourceLayout?.().child('payload');
  expect(layout).toBeDefined();
  for (const name of ['fragment', 'addressed', 'pairMember', 'directMember']) {
    expect(targets.has(name), name).toBe(true);
    expect(layout?.child(name)?.isDerived, name).toBe(true);
  }
  expect(targets.has('visible')).toBe(false);
  expect(layout?.child('visible')?.isDerived).toBe(false);
  expect(layout?.child('pair')).toBeUndefined();
});
