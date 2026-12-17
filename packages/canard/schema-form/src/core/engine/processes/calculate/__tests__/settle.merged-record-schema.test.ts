import { expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { step } from '../../../__tests__/step-reference/step';
import { WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';

it('publishes facets from both selected declarations at one item position', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: [
          {
            controls: { active: '../a' },
            items: {
              type: ['string', 'null'],
              minLength: 3,
              enum: ['aaa', 'bbb'],
            },
          },
          {
            controls: { active: '../b' },
            items: {
              type: ['string', 'number'],
              pattern: '^b',
              maxLength: 4,
              enum: ['bbb', 'ccc'],
            },
          },
        ],
      },
    },
  };
  const value = { a: true, b: true, list: ['bbb'] };
  const { root } = createTestTree(schema);
  const reference = step(schema, undefined, { kind: 'load', value });
  settleFieldNodeMount(root, value, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  const item = root.__childrenByName__!.list.__childrenByName__!['0'];
  expect(item.__schema__.schema).toMatchObject({
    minLength: 3,
    maxLength: 4,
    pattern: '^b',
    enum: ['bbb'],
  });
});
