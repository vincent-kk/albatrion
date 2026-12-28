import { expect, it, vi } from 'vitest';

import {
  type FieldNode,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import * as admission from '../../../prepare/utils/compileGraph/utils/readAdmissionFeatures';

const number = { type: 'number' };

/**
 * Open a form whose field `u` takes an object and a list, with a condition on `u/h`. The compiler refuses the two
 * together, so it is told here that it may lay them out.
 */
function openMixedForm(value: object): FieldNode {
  const { readAdmissionFeatures } = admission;
  const facts = vi
    .spyOn(admission, 'readAdmissionFeatures')
    .mockImplementation((root) => ({
      ...readAdmissionFeatures(root),
      allowsSourceLayouts: true,
    }));
  try {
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
    expect(facts).toHaveBeenCalledTimes(1);
    return root;
  } finally {
    facts.mockRestore();
  }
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
