import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { readEngineCheckpoint } from '../../../__tests__/fixtures/readEngineCheckpoint';

const schema = {
  type: 'object',
  properties: {
    left: { type: 'boolean' },
    right: { type: 'boolean' },
    p: { type: ['string', 'number', 'boolean'] },
  },
  anyOf: [
    {
      controls: { active: './left === true' },
      properties: { p: { type: ['string', 'number'] } },
    },
    {
      controls: { active: './right === true' },
      properties: { p: { type: ['number', 'boolean'] } },
    },
  ],
} as const;

it.each([
  {
    label: 'one selected branch',
    left: true,
    right: false,
    types: ['string', 'number'],
    value: '2',
  },
  {
    label: 'two intersecting branches',
    left: true,
    right: true,
    types: ['number'],
    value: 2,
  },
  {
    label: 'no selected branch',
    left: false,
    right: false,
    types: ['string', 'number', 'boolean'],
    value: '2',
  },
])('matches anyOf with $label', ({ left, right, types, value }) => {
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: { left, right, p: '2' },
  });
  const reading = readEngineCheckpoint(root).get('/p');
  expect(reading).toMatchObject({ types, output: value });
});
