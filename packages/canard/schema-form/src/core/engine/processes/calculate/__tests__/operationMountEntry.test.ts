import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { step } from '../../../__tests__/step-reference/step';
import { dispatchMount } from '../../dispatch';
import { readFormState } from './fixtures/readFormState';
import { withoutCallableIdentity } from './fixtures/withoutCallableIdentity';

/** What a handler reads of the form: every child as its node shows it, and a node shows none of its own rules. */
const SHOWN = {
  type: 'object',
  properties: {
    loaded: { type: 'string' },
    chosen: { type: 'string', default: 'default' },
    filled: { type: 'string' },
  },
};

it('publishes a mount from protected caller data, defaults and the solved handler snapshot', () => {
  const called: { value: unknown; context: object }[] = [];
  const schema = {
    type: 'object',
    properties: {
      loaded: { type: 'string' },
      chosen: {
        type: 'string',
        default: 'default',
        controls: {
          inject: (value: unknown, context: unknown) => {
            // A handler reads the children of its schemas while it runs; the form goes on after it.
            called.push(
              withoutCallableIdentity({ value, context }) as (typeof called)[0],
            );
            return { '/loaded': 'kept input wins', '/filled': 'from handler' };
          },
        },
      },
      filled: { type: 'string' },
    },
  } as const;
  const initial = { loaded: 'supplied' };
  const expected = step(schema, undefined, { kind: 'load', value: initial });
  const expectedCalls = called.splice(0);
  const { root } = createDispatchTree(schema);
  dispatchMount(root, initial);
  expect(root.__outputValue__).toStrictEqual(expected.readings.get('')?.output);
  expect(called).toEqual(
    expectedCalls.map(({ value, context }) => ({
      value,
      context: { ...context, parentJSONSchema: SHOWN, rootJSONSchema: SHOWN },
    })),
  );
  expect(readFormState(root).loadSnapshot).toStrictEqual(initial);
});
