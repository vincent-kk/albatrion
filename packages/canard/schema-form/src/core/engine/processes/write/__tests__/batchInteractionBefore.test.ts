import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../structures/record';
import { FieldNodeState } from '../../../foundations/types/state';
import { dispatchBatch } from '../utils/entry/dispatchBatch';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchSetState } from '../utils/entry/dispatchSetState';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';

it('delivers one state change from the batch start to its end when a settled clear precedes two state patches', () => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: {
      clear: { type: 'boolean' },
      target: { type: 'string', controls: { resetInteraction: '../clear' } },
    },
  });
  dispatchMount(root, { clear: false, target: 'X' });
  const { clear, target } = root.__childrenByName__ ?? {};
  if (!clear || !target) throw Error('Expected both live fields');
  dispatchSetState(target, { [FieldNodeState.Edited]: true });
  expect(runtime.globalState).toEqual({ [FieldNodeState.Edited]: true });
  const states: unknown[] = [];
  subscribeFieldNode(target, ({ type, payload }) => {
    if (type & FieldNodeEventType.UpdateState)
      states.push(payload?.[FieldNodeEventType.UpdateState]);
  });
  dispatchBatch(root, () => {
    dispatchSetValue(clear, true);
    dispatchSetState(target, { [FieldNodeState.Touched]: true });
    dispatchSetState(target, { [FieldNodeState.Touched]: true });
  });
  expect(states).toEqual([target.__state__]);
  expect(target.__state__[FieldNodeState.Edited]).toBeFalsy();
  expect(target.__state__[FieldNodeState.Touched]).toBe(true);
  expect(runtime.globalState).toEqual({ [FieldNodeState.Touched]: true });
});
