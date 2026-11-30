import { expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../blueprint';
import { dispatchMount, dispatchRemove, dispatchSetValue } from '../../write';
import { readFieldNodeWatchValues } from '../publish/utils/readings/readFieldNodeWatchValues';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';

it('rebinds a retained watcher after an actual array rekey and reads its live source', () => {
  const schema: BlueprintSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        source: { type: 'string' },
        watcher: { type: 'string', controls: { watch: ['../source'] } },
      },
    },
  };
  runOnStepReference(schema, () => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, [
      { source: 'first', watcher: 'a' },
      { source: 'second', watcher: 'b' },
    ]);
    const retained = getDispatchNode(root, '1', 'watcher');
    expect(readFieldNodeWatchValues(retained)).toEqual(['second']);
    dispatchRemove(root, 0);
    expect(getDispatchNode(root, '0', 'watcher')).toBe(retained);
    expect(retained.path).toBe('/0/watcher');
    dispatchSetValue(getDispatchNode(root, '0', 'source'), 'changed');
    expect(readFieldNodeWatchValues(retained)).toEqual(['changed']);
  });
});
