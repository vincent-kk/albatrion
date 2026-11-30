import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { step } from '../../__tests__/step-reference/step';
import { dispatchMount } from '../../write';
import { readFormState } from '../publish/utils/record/readFormState';
import * as priorSettlement from '../utils/settlement/finishSettlement';
import { withoutCallableIdentity } from './fixtures/withoutCallableIdentity';

it('publishes a mount from protected caller data, defaults and the solved handler snapshot', () => {
  const called: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      loaded: { type: 'string' },
      chosen: {
        type: 'string',
        default: 'default',
        controls: {
          injectTo: (value: unknown, context: unknown) => {
            called.push({ value, context });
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
  const finish = vi.spyOn(priorSettlement, 'finishSettlement');
  try {
    dispatchMount(root, initial);
    expect(root.__outputValue__).toStrictEqual(
      expected.readings.get('')?.output,
    );
    expect(withoutCallableIdentity(called)).toEqual(
      withoutCallableIdentity(expectedCalls),
    );
    expect(readFormState(root).loadSnapshot).toStrictEqual(initial);
    expect(finish).not.toHaveBeenCalled();
  } finally {
    finish.mockRestore();
  }
});
