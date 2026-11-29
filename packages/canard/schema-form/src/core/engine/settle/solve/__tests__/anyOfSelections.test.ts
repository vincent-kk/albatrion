import { expect, it } from 'vitest';

import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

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
};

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
])('matches anyOf with $label', ({ label, left, right, types, value }) => {
  let verified = false;
  recordFirstReferenceSolves(
    () =>
      step(schema, undefined, { kind: 'load', value: { left, right, p: '2' } }),
    (incoming, facts) => {
      const { actual } = expectReferenceState(schema, incoming, facts, label);
      if (actual.kind !== 'solved')
        throw new Error('Expected complete solution');
      const reading = [...actual.view.fields.values()].find(
        ({ context }) => context.dataPath === '/p',
      );
      expect(reading).toMatchObject({ types, output: value });
      verified = true;
    },
  );
  expect(verified).toBe(true);
});
