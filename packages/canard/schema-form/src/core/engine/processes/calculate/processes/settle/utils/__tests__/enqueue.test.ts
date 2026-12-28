import { expect, it } from 'vitest';

import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { OccurrenceList } from '../lists/OccurrenceList';
import { enqueue } from '../queue/enqueue';

it('lists a formula once until a wave takes the list', () => {
  const ruleQueue = new OccurrenceList();
  const state = {
    kind: [LEAF, LEAF],
    queuedAt: [-1, -1],
    observation: 4,
    work: { ruleQueue },
  } as unknown as State;
  for (const id of [1, 0, 1]) enqueue(state, id);
  expect([...ruleQueue]).toEqual([1, 0]);
  ruleQueue.clear();
  // The wave that took the list raises the clock. Until then a formula it has taken is not listed again.
  enqueue(state, 1);
  expect([...ruleQueue]).toEqual([]);
  state.observation++;
  enqueue(state, 1);
  expect([...ruleQueue]).toEqual([1]);
});
