import { expect, it } from 'vitest';

import {
  compileForm,
  createEngineState,
} from './fixtures/createEngineState';
import { operate } from '../operate';
import { beginOperation } from '../writes/beginOperation';
import { updateSubscriptions } from '../../../utils/equations/readRecursiveConsumed/utils/updateSubscriptions';
import { rollback } from '../../../utils/journal/rollback';

// The forms the engine serves today do not reach this change at an occurrence that outlives the operation, so it is made here.
it('gives an occurrence its readers back', () => {
  const engineState = createEngineState(
    compileForm({
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'number' } },
    }),
  );
  operate(
    engineState,
    { context: {}, initialData: undefined },
    { kind: 'load', scope: 'mount', value: undefined },
  );
  const state = engineState.state!;
  const [reader, left, entered] = [1, 0, 2];
  state.extReaders[left] = new Set([reader]);
  beginOperation(state);
  updateSubscriptions(state, reader, new Set([left]), new Set([entered]));
  expect([state.extReaders[left], state.extReaders[entered]]).toStrictEqual([
    new Set(),
    new Set([reader]),
  ]);
  rollback(state, state.kind.length);
  expect([state.extReaders[left], state.extReaders[entered]]).toStrictEqual([
    new Set([reader]),
    new Set(),
  ]);
});
