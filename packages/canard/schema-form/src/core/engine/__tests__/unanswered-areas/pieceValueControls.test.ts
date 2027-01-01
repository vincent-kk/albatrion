import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const field = { ...number, controls: { default: 5 } };
const piece = { ...number, default: 6, controls: { default: 8 } };

it.each([
  { allOf: [piece] },
  { if: {}, then: piece },
  { oneOf: [{ ...piece, controls: { active: '../off === undefined', default: 8 } }] },
])('applies the control before the same fragment’s default in %j', (part) => {
  const readings = playForm({
    name: 'piece default',
    schema: { type: 'object', properties: { f: { ...field, ...part } } },
    initial: {},
    steps: [],
  }, undefined, (root) => {
    expect(root.find('/f')?.jsonSchema).toHaveProperty('controls.default', 8);
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual({ f: 8 });
});

it('uses only applied settings and skips an undefined control', () => {
  const readings = playForm({
    name: 'absent fragment settings',
    schema: {
      type: 'object',
      properties: {
        off: { ...field, allOf: [{ ...number, controls: { active: false, default: 8 } }] },
        optional: { ...field, oneOf: [piece] },
        open: { ...field, oneOf: [{ ...piece, controls: { active: true, default: 8 } }] },
        fallback: { ...field, allOf: [{ ...piece, controls: { default: undefined } }] },
      },
    },
    initial: {},
    steps: [],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual({ off: 5, optional: 5, open: 5, fallback: 6 });
});

it('uses the place’s piece before the target’s piece in both array positions', () => {
  const row = { $ref: '#/$defs/D', allOf: [piece] };
  const readings = playForm({
    name: 'piece settings across a reference',
    schema: {
      type: 'array',
      $defs: { D: { ...number, allOf: [field] } },
      prefixItems: [row],
      items: row,
    },
    initial: [null, null],
    steps: [],
  }, undefined, (root) => {
    for (const path of ['/0', '/1'])
      expect(root.find(path)?.jsonSchema).toHaveProperty('controls.default', 8);
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual([8, 8]);
});

it('observes the selected empty formula until its piece leaves', () => {
  const readings = playForm({
    name: 'blank on the piece',
    schema: {
      type: 'object',
      properties: {
        s: number,
        f: {
          ...number,
          controls: { derived: '/s + 1' },
          allOf: [{ ...number, controls: { active: '/s === 1', derived: '' } }],
        },
      },
    },
    initial: { s: 1 },
    steps: [{ set: ['s', 2] }, { set: ['s', 1] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    { s: 1 }, { s: 2, f: 3 }, { s: 1, f: 3 },
  ]);
});
