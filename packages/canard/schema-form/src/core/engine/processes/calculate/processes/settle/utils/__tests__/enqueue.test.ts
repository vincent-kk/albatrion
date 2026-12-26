import { expect, it } from 'vitest';

import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';

it('lists a formula once until a wave takes the list', () => {
  const state = {
    kind: [LEAF, LEAF],
    queuedAt: [-1, -1],
    observation: 4,
    work: { ruleQueue: [] },
  } as unknown as State;
  for (const id of [1, 0, 1]) enqueue(state, id);
  expect(state.work.ruleQueue).toEqual([1, 0]);
  state.work.ruleQueue = [];
  state.observation++;
  enqueue(state, 1);
  expect(state.work.ruleQueue).toEqual([1]);
});
