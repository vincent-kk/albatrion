import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

/*
 * A field that leaves and returns within one input shows the source it kept. What a rule wrote to it meanwhile found a hidden
 * field, and what a rule writes as it returns finds a value that is protected until the input settles. Only a field without a
 * source takes the value of the rule.
 */

const inject = (target: string, value: unknown) => ({
  type: 'string' as const,
  controls: {
    inject: (source: unknown) => (source ? { [target]: value } : {}),
  },
});

const SCHEMA: AuthoredSchema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    o: {
      type: 'object',
      controls: { active: '/on === true' },
      properties: { y: { type: 'string' }, x: { type: 'string' } },
    },
    src: inject('../o/y', 'new'),
    reopen: inject('../on', true),
  },
};

it.each([
  ['its own value', { y: 'old', x: 'x0' }, { y: 'old', x: 'x0' }],
  ['the value of a rule where it had none', { x: 'x0' }, { y: 'new', x: 'x0' }],
])(
  'a field that leaves and returns in one input shows %s',
  (_title, initial, shown) => {
    const root = nodeFromJSONSchema({
      jsonSchema: SCHEMA,
      defaultValue: { on: true, o: initial },
      validationMode: ValidationMode.None,
    });
    root.setValue({ on: false, src: 's', reopen: 'r' }, WriteOption.Merge);
    expect(root.find('/o')!.value).toEqual(shown);
    expect(root.inactiveValues).toEqual([]);
  },
);

it('a rule that shows an object again and writes into it changes nothing the object kept', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        ...SCHEMA.properties,
        src: {
          type: 'string',
          controls: {
            inject: (source) =>
              source ? { '../on': true, '../o/y': 'new' } : {},
          },
        },
        closeAgain: {
          type: 'string',
          controls: {
            derived: '/o/y === "new" ? "closed" : /closeAgain',
            inject: (value) => (value === 'closed' ? { '../on': false } : {}),
          },
        },
      },
    } as AuthoredSchema,
    defaultValue: { on: true, o: { y: 'y0' } },
    validationMode: ValidationMode.None,
  });
  root.setValue({ on: false, src: 's' }, WriteOption.Merge);
  expect(root.value).toEqual({ on: true, src: 's', o: { y: 'y0' } });
  expect(root.inactiveValues).toEqual([]);
});
