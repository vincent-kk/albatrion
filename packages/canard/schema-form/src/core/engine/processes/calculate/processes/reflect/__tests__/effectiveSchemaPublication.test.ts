import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../../../structures/record';
import {
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../../../dispatch';

it('keeps an equal schema reference on a neighbour selection and a round trip', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { flag: { type: 'number' } },
    oneOf: [
      { controls: { active: './flag === 0' }, title: 'same' },
      { controls: { active: './flag === 1' }, title: 'same' },
      { controls: { active: './flag === 2' }, title: 'different' },
    ],
  });
  dispatchMount(root, { flag: 0 });
  const flag = root.__childrenByName__?.flag;
  if (!flag) throw Error('Expected a flag field');
  const onSchema = vi.fn();
  subscribeFieldNode(root, ({ type }) => {
    if (type & FieldNodeEventType.UpdateJsonSchema) onSchema();
  });
  const before = root.__schema__.schema;
  expect(before).toMatchObject({ title: 'same' });
  dispatchSetValue(flag, 1);
  expect(root.__schema__.schema).toBe(before);
  expect(onSchema).not.toHaveBeenCalled();
  dispatchSetValue(flag, 2);
  expect(root.__schema__.schema).toMatchObject({ title: 'different' });
  dispatchSetValue(flag, 1);
  expect(root.__schema__.schema).toBe(before);
  expect(onSchema).toHaveBeenCalledTimes(2);
});
