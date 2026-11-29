import { expect, it } from 'vitest';

import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it('keeps shared and exact-target failures distinct in authored occurrence order', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      q: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: '@.fail(./p)' },
        properties: {
          p: { type: 'number' },
          q: { options: { omitEmpty: false } },
        },
      },
      {
        controls: { active: '@.fail(./q)' },
        properties: { witness: { type: 'string' } },
      },
    ],
  };
  const context = {
    fail(value: unknown) {
      throw new Error(String(value));
    },
  };
  let verified = false;
  recordFirstReferenceSolves(
    () =>
      step(schema, undefined, {
        kind: 'load',
        value: { p: '2', q: 'held' },
        context,
      }),
    (incoming, facts) => {
      const { actual } = expectReferenceState(
        schema,
        incoming,
        facts,
        'separate condition failures',
      );
      expect(
        actual.evaluations
          .filter(({ error }) => error)
          .map(({ declaration, target }) => [declaration, target?.path]),
      ).toEqual([
        ['#/allOf/0/controls/active', ['p']],
        ['#/allOf/0/controls/active', undefined],
        ['#/allOf/1/controls/active', undefined],
      ]);
      verified = true;
    },
  );
  expect(verified).toBe(true);
});
