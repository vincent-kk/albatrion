import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchInsert, dispatchMount, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';

it('a decision whose owner no longer binds its gate after an insert in the same round is replaced, not judged', () => {
  const schema: BlueprintSchema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: [
          {
            controls: { active: true },
            prefixItems: [
              { type: 'object', properties: { v: { type: 'string' } } },
              {
                type: 'object',
                controls: { active: '../../on' },
                options: { terminal: true },
              },
            ],
          },
          {
            controls: { active: false },
            prefixItems: [{ type: 'boolean' }, { type: 'boolean' }],
          },
        ],
      },
    },
  };
  const { root } = createDispatchTree(schema);
  const value = { v: '123' };
  dispatchMount(root, { on: false, list: [value] });
  const list = getDispatchNode(root, 'list');
  dispatchInsert(list, 0, {});
  dispatchSetValue(getDispatchNode(root, 'on'), true);
  const expected = { on: true, list: [{}, value] };
  expect(root.__value__).toEqual(expected);
  expect(root.__outputValue__).toEqual(expected);
});
