import { expect, it, vi } from 'vitest';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { WriteOption } from '../../types/value';
import { dispatchSetValue } from '../../write';
import { settle } from '../settle';
import { callerWrite } from '../utils/operation/callerWrite';
import { createSettlementState } from '../utils/operation/createSettlementState';

it('handler public writes are refused', () => {
  const attempt = vi.fn();
  const schema = {
    type: 'object',
    properties: {
      source: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) => {
            if (!value) return undefined;
            attempt();
            return { '/target': 'returned' };
          },
        },
      },
      other: {
        type: 'boolean',
        controls: {
          derived: '../source',
          injectTo: (value: unknown) =>
            value ? { '/otherTarget': 'other' } : undefined,
        },
      },
      target: { type: 'string' },
      otherTarget: { type: 'string' },
    },
  };
  const { root, blueprint } = createTestTree(schema, undefined, {
    bindUnionChildren: true,
    deferRecursiveShape: true,
  });
  const state = createSettlementState(blueprint, {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  root.runtime.refuseSettlementCallbackWrite = (path) => {
    if (!state.refuseCallbackWrite) return false;
    state.refuseCallbackWrite(path);
    return true;
  };
  attempt.mockImplementation(() =>
    dispatchSetValue(root, { target: 'nested' }),
  );
  settle(state, {
    kind: 'load',
    scope: 'mount',
    value: { source: false, target: 'original' },
    option: WriteOption.None,
  });
  const result = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['source'] }, true, WriteOption.None),
  });
  expect(attempt).toHaveBeenCalledOnce();
  expect(root.runtime.commitNumber).toBeUndefined();
  expect(result).toMatchObject({
    reports: [{ kind: 'handlerWriteRefused', path: '' }],
    published: {
      output: {
        source: true,
        other: true,
        target: 'original',
        otherTarget: 'other',
      },
    },
  });
  expect(state.refuseCallbackWrite).toBeUndefined();
});
