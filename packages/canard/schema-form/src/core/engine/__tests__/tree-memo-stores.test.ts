import { expect, it } from 'vitest';

import { getCommittedDeclarationKey } from '../foundations/utils/controls/getCommittedDeclarationKey';
import {
  disposeFieldNodeTree,
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeFormReset as resetFieldNodeForm,
  settleFieldNodeSubtreeReset as resetFieldNodeSubtree,
} from '../processes/calculate';
import { createTestTree } from './fixtures/createTestTree';

const schema = {
  type: 'object',
  properties: {
    values: { type: 'array', items: { type: 'string' } },
    sibling: { type: 'string' },
  },
};
it('keeps the items of two trees sharing one blueprint independent', () => {
  const options = { cache: new WeakMap() };
  const { root: first } = createTestTree(schema, undefined, options);
  const { root: second } = createTestTree(schema, undefined, options);
  expect(second.runtime.blueprint).toBe(first.runtime.blueprint);
  loadFieldNodeAtMount(first, { values: ['a'], sibling: 'x' });
  loadFieldNodeAtMount(second, { values: ['b', 'c'], sibling: 'y' });
  const left = first.__childrenByName__!.values;
  const right = second.__childrenByName__!.values;
  expect(left.children).toHaveLength(1);
  expect(right.children).toHaveLength(2);
  expect(left.children![0].blueprintNode).toBe(
    right.children![0].blueprintNode,
  );
  expect(first.__value__).toEqual({ values: ['a'], sibling: 'x' });
  expect(second.__value__).toEqual({ values: ['b', 'c'], sibling: 'y' });
});

it('drops recomputable memos on form reset and disposal, preserving them on partial reset', () => {
  const { root } = createTestTree({
    ...schema,
    properties: {
      ...schema.properties,
      twin: { type: 'string', controls: { derived: '../sibling' } },
    },
  });
  const value = { values: ['a'], sibling: 'x' };
  loadFieldNodeAtMount(root, value);
  const { values } = root.__childrenByName__!;
  getCommittedDeclarationKey(values);
  resetFieldNodeSubtree(values);
  const runtime = root.runtime;
  resetFieldNodeForm(root, value);
  expect(root.runtime).toBe(runtime);
  disposeFieldNodeTree(root);
});
