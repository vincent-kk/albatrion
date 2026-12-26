import { expect, it } from 'vitest';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import {
  compileForm,
  createEngineState,
} from './fixtures/createEngineState';
import { operate } from '../operate';
import { beginOperation } from '../writes/beginOperation';
import { setWorkingContainerRoute } from '../../../utils/cells/setWorkingContainerRoute';
import { updateSubscriptions } from '../../../utils/equations/readRecursiveConsumed/utils/updateSubscriptions';
import { rollback } from '../../../utils/journal/rollback';

// The forms the engine serves today reach neither change at an occurrence that outlives the operation, so both are made here.
it('gives a container its route back and an occurrence its readers back', () => {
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
  setWorkingContainerRoute(state, 0, ARRAY);
  updateSubscriptions(state, reader, new Set([left]), new Set([entered]));
  expect([
    state.kind[0],
    state.extReaders[left],
    state.extReaders[entered],
  ]).toStrictEqual([ARRAY, new Set(), new Set([reader])]);
  rollback(state, state.kind.length);
  expect([
    state.kind[0],
    state.extReaders[left],
    state.extReaders[entered],
  ]).toStrictEqual([OBJECT, new Set([reader]), new Set()]);
});
