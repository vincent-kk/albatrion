import { expect, it } from 'vitest';

import { expectReferenceState } from './reference/expectReferenceState';
import { observeReferenceFailures } from './reference/observeReferenceFailures';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';
import { replayReferenceSolve } from './reference/replayReferenceSolve';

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

it.each([true, false])(
  'measures callback ordering under two native schedules with a dependency %s',
  (dependent) => {
    const schema = {
      type: 'object',
      properties: {
        left: { type: 'string', controls: { derived: '@.fail()' } },
        right: {
          type: 'string',
          controls: {
            derived: dependent ? '@.fail(../left)' : '@.fail()',
          },
        },
      },
    };
    let verified = false;
    recordFirstReferenceSolves(
      () =>
        step(schema, undefined, {
          kind: 'load',
          value: {},
          context: {
            fail() {
              throw new Error('authored failure');
            },
          },
        }),
      (incoming, facts) => {
        const forward = replayReferenceSolve(schema, incoming, facts);
        const reverse = forward.reverseReferenceOrder();
        const order = (observation: typeof reverse) =>
          observeReferenceFailures(
            observation.failures,
            forward.before,
            observation.after,
          ).map(([path]) => path);
        expect(order(forward)).toEqual(['/left', '/right']);
        expect(order(reverse)).toEqual(
          dependent ? ['/left', '/right'] : ['/right', '/left'],
        );
        for (const { reports } of [forward, reverse]) {
          expect(reports.map(({ path }) => path)).toEqual(['/left', '/right']);
        }
        expectReferenceState(schema, incoming, facts, 'native failure order');
        verified = true;
      },
    );
    expect(verified).toBe(true);
  },
);
