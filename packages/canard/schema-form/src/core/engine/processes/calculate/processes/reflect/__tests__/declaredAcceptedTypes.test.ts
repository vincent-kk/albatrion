import { expect, it } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../../surface';
import { play } from '../../../../../__tests__/step-reference/play';
import { step } from '../../../../../__tests__/step-reference/step';
import type { AuthoredSchema } from '../../../../../foundations/types/jsonSchema';

/** Child schemas used by the property and item hints. */
const number = { type: 'number' } as const;

/** Readings captured at the pre-change engine for representative based fields. */
const cases = [
  {
    name: 'explicit null and enum',
    base: { type: ['string', 'null'] },
    fragment: { enum: ['a', 'b'] },
    types: ['string', 'null'],
    kind: 'string',
    value: null,
  },
  {
    name: 'nullable string and enum',
    base: { type: 'string', nullable: true },
    fragment: { enum: ['a', 'b'] },
    types: ['string', 'null'],
    kind: 'string',
    value: null,
  },
  {
    name: 'nullable object and properties',
    base: { type: ['object', 'null'], properties: { x: number } },
    fragment: { properties: { y: number } },
    types: ['object', 'null'],
    kind: 'object',
    value: null,
  },
  {
    name: 'nullable array and items',
    base: { type: ['array', 'null'], items: number },
    fragment: { items: { minimum: 0 } },
    types: ['array', 'null'],
    kind: 'array',
    value: null,
  },
  {
    name: 'union and enum',
    base: { type: ['string', 'number'] },
    fragment: { enum: ['a', 'b'] },
    types: ['string', 'number'],
    kind: 'union',
    value: 2,
  },
  {
    name: 'union and const',
    base: { type: ['string', 'number'] },
    fragment: { const: 'a' },
    types: ['string', 'number'],
    kind: 'union',
    value: 2,
  },
  {
    name: 'number and string enum',
    base: number,
    fragment: { enum: ['x'] },
    types: ['number'],
    kind: 'number',
    value: 1,
  },
] as const;

it.each(cases)('keeps the base types with $name', (row) => {
  const schema: AuthoredSchema = {
    type: 'object',
    properties: { active: { type: 'boolean' }, v: row.base },
    allOf: [
      {
        controls: { active: './active' },
        properties: { v: row.fragment },
      },
    ],
  };
  const input = { active: false, v: row.value };
  const root = buildFieldNodeTree({ jsonSchema: schema });
  mountFieldNode(root, input);
  let reference = play(schema, input);
  const field = root.find('/v');
  if (!field) throw new Error('Expected the base field');
  const operations = [
    { path: '/active', value: true },
    { path: '/v', value: row.value },
    { path: '/active', value: false },
  ];
  for (let index = 0; index <= operations.length; index++) {
    const operation = operations[index - 1];
    if (operation) {
      reference = step(schema, reference.state, operation);
      expect
        .soft(() => root.find(operation.path)?.setValue(operation.value))
        .not.toThrow();
    }
    const reading = reference.readings.get('/v');
    expect(reading).toMatchObject({
      nodeType: row.kind,
      types: row.types,
      value: row.value,
    });
    expect(reading?.hasTypeConflict).toBeUndefined();
    expect(root.find('/v')).toBe(field);
    expect.soft(field.type).toBe(reading?.nodeType);
    const hint = field.jsonSchema;
    if (typeof hint !== 'object') throw new Error('Expected a schema hint');
    const types = isArray(hint.type) ? [...hint.type] : [hint.type];
    if (hint.nullable && !types.includes('null')) types.push('null');
    expect.soft(types).toEqual(reading?.types);
    expect.soft(field.children?.map(({ name }) => name) ?? []).toEqual([]);
    expect.soft(field.value).toEqual(reading?.value);
    expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
  }
});
