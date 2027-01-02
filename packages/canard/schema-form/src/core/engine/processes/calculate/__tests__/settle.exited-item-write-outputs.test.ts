import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { dispatchMount, dispatchSetValue, subscribeFieldNode } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { runOnStepReference } from './fixtures/runOnStepReference';

it('H4 ignores a write to an exited item and keeps a later leaf write and its deliveries', () => {
  const schema: BlueprintSchema = {
    type: 'object',
    properties: {
      group: { type: 'object', properties: { stable: { type: 'number' } } },
      other: { type: 'array', items: { type: 'number' } },
    },
  };
  runOnStepReference(schema, () => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { group: { stable: 0 }, other: [7] });
    const group = getDispatchNode(root, 'group');
    const leaf = getDispatchNode(root, 'group', 'stable');
    const seen: string[] = [];
    for (const node of [root, group, leaf])
      subscribeFieldNode(node, (event) => {
        if (event.type & FieldNodeEventType.UpdateValue) seen.push(node.path);
      });
    const retired = getDispatchNode(root, 'other', '0');
    dispatchSetValue(getDispatchNode(root, 'other'), []);
    expect(retired.isDetached).toBe(true);
    dispatchSetValue(retired, 11);
    expect(readRetainedSlotSource(root, '/other/0', 'number')).toBeUndefined();
    seen.length = 0;
    dispatchSetValue(leaf, 1);
    expect(root.__outputValue__).toEqual({ group: { stable: 1 } });
    expect(readRetainedSlotSource(root, '/other/0', 'number')).toBeUndefined();
    expect(seen).toEqual(['', '/group', '/group/stable']);
  });
});
