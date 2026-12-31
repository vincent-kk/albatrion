import { expect, it } from 'vitest';

import {
  type FieldNode,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

const number = { type: 'number' };

/** Open a form whose field `u` is an object or a list by its value, with a condition on `u/h`. */
function openMixedForm(value: object): FieldNode {
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        u: {
          type: ['object', 'array'],
          properties: {
            a: number,
            h: { ...number, controls: { active: '/on === 1' } },
          },
          items: number,
        },
      },
    } as any,
    defaultValue: value,
  }) as unknown as FieldNode;
  mountFieldNode(root);
  return root;
}
const merge = (root: FieldNode, value: object) =>
  root.setValue(value as never, SetValueOption.Merge);

it('lists no row that ended when its list became an object', () => {
  const root = openMixedForm({ on: 1, u: [1, 2] });
  merge(root, { u: { a: 3 } });
  expect(root.outputValue).toEqual({ on: 1, u: { a: 3 } });
  expect(root.inactiveValues).toEqual([]);
});

it('lists the hidden field of the object, and nothing once the list is back', () => {
  const root = openMixedForm({ on: 1, u: [1, 2] });
  merge(root, { u: { a: 3, h: 5 } });
  merge(root, { on: 0 });
  expect(root.inactiveValues).toEqual([{ path: '/u/h', value: 5 }]);
  merge(root, { u: [7] });
  expect(root.outputValue).toEqual({ on: 0, u: [7] });
  expect(root.inactiveValues).toEqual([]);
});
