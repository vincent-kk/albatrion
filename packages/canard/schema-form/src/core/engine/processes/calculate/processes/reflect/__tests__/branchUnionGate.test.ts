import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { step } from '../../../../../__tests__/step-reference/step';

it('keeps its named source and edits a text while a gate narrows away object', () => {
  const schema = {
    type: 'object',
    properties: {
      narrow: { type: 'boolean' },
      u: {
        type: ['object', 'string'],
        properties: { a: { type: 'string' } },
        allOf: [{ type: 'string', controls: { active: '../narrow' } }],
      },
    },
  } as const;
  const value = { narrow: false, u: { a: 'kept' } };
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  const union = root.find('/u')!;
  let reference = step(schema, undefined, { kind: 'load', value });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(union.find('/u/a')?.value).toBe('kept');

  for (const narrow of [true, false]) {
    root.find('/narrow')!.setValue(narrow);
    reference = step(schema, reference.state, {
      path: '/narrow',
      value: narrow,
    });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect(root.find('/u')).toBe(union);
    expect(union.strategy).toBe(narrow ? 'terminal' : 'branch');
    expect(union.type).toBe('union');
    const effective = union.jsonSchema;
    if (typeof effective === 'boolean') throw Error('Expected a schema record');
    expect([effective.type].flat()).toEqual(
      reference.readings.get('/u')?.types,
    );
    const child = reference.readings.get('/u/a')!;
    expect(child.isLive).toBe(!narrow);
    if (child.isLive) expect(union.find('/u/a')?.value).toEqual(child.value);
    else {
      expect(union.children).toBeNull();
      expect(union.find('/u/a')).toBeNull();
      expect(union.inactiveValues).toContainEqual({
        path: '/u/a',
        value: child.keptSource,
      });
    }
  }
});
