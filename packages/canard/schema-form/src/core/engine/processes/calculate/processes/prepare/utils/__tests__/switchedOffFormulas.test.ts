import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import type { FieldNode } from '@/schema-form/core/surface';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const number = { type: 'number' };
const $defs = {
  list: { type: 'array', items: number, controls: { derived: '/s' } },
  leaf: { ...number, controls: { derived: '/s' } },
};
/** The same field without a piece, and with one that always applies and says nothing about the formula. */
const PIECES = { alone: {}, 'beside a piece': { allOf: [{ title: 'a' }] } };

/** Name the fields whose change wakes the formula of `field`, or the refusal of the form. */
function listSuppliers(field: object): readonly string[] | string {
  const properties = { s: number, u: number, field };
  const compiled = compileGraph(
    buildGraphInput(
      blueprint({ type: 'object', properties, $defs } as AuthoredSchema),
    ),
  );
  if (typeof compiled === 'string') return compiled;
  const { key, reads } = compiled.graph;
  return reads[key.indexOf('field')].map((read) => key[read]);
}

describe.each(Object.entries(PIECES))('a formula %s', (_, piece) => {
  it.each([
    ['that an empty text replaces', { $ref: '#/$defs/leaf', controls: { derived: '', watch: ['/u'] } }, []],
    ['that is an empty text', { ...number, controls: { derived: '', watch: ['/s'] } }, []],
    ['that another one replaces', { $ref: '#/$defs/leaf', controls: { derived: '/u' } }, ['u']],
    ['that watches', { $ref: '#/$defs/leaf', controls: { watch: ['/u'] } }, ['s', 'u']],
    ['of a list that an empty text replaces', { $ref: '#/$defs/list', controls: { derived: '' } }, []],
    ['of a list', { $ref: '#/$defs/list' }, 'derivedContainer'],
  ])('waits for what it reads alone: one %s', (__, field, suppliers) => {
    expect(listSuppliers({ ...field, ...piece })).toEqual(suppliers);
  });

  it('leaves a list to the user where an empty text replaces it', () => {
    const field = { $ref: '#/$defs/list', controls: { derived: '' }, ...piece };
    const properties = { s: number, field };
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties, $defs } as AuthoredSchema,
      defaultValue: { s: 1, field: [4] } as never,
    }) as FieldNode;
    expect(root.outputValue).toEqual({ s: 1, field: [4] });
    root.find('/s')!.setValue(2);
    expect(root.outputValue).toEqual({ s: 2, field: [4] });
  });
});

it.each([
  ['the empty text', { $ref: '#/$defs/list', allOf: [{ controls: { active: '../s === 1', derived: '' } }] }],
  ['the formula', { type: 'array', items: number, controls: { derived: '' }, allOf: [{ controls: { active: '../s === 1', derived: '/s' } }] }],
])('refuses a list whose formula can write once a condition decides %s', (_, field) => {
  expect(listSuppliers(field)).toBe('derivedContainer');
});
