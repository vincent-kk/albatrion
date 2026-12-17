import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { expect, it } from 'vitest';

import {
  disposeFieldNodeTree,
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeFormReset as resetFieldNodeForm,
  settleFieldNodeSubtreeReset as resetFieldNodeSubtree,
} from '../processes/calculate';
import { WriteOption } from '../foundations/types/value';
import { getCommittedDeclarationKey } from '../foundations/utils/controls/getCommittedDeclarationKey';
import { createPlainNode } from './fixtures/createPlainNode';
import { createTestTree } from './fixtures/createTestTree';

const schema = {
  type: 'object',
  properties: {
    values: { type: 'array', items: { type: 'string' } },
    sibling: { type: 'string' },
  },
};
it('keeps count and shape memos independent for two trees sharing one blueprint', () => {
  const { root: first, blueprint } = createTestTree(schema);
  const { root: holder } = createTestTree(schema);
  holder.runtime.blueprint = blueprint;
  const second = createPlainNode(blueprint.root, null, holder.runtime);
  loadFieldNodeAtMount(
    first,
    { values: ['a'], sibling: 'x' },
    WriteOption.Overwrite,
  );
  loadFieldNodeAtMount(
    second,
    { values: ['b', 'c'], sibling: 'y' },
    WriteOption.Overwrite,
  );
  const left = first.__childrenByName__!.values;
  const right = second.__childrenByName__!.values;
  const selected = readRetiredObservation(left.behavior, 'declareChildren')(left);
  readRetiredObservation(right.behavior, 'declareChildren')(right);
  expect(readRetiredObservation(left.behavior, 'declareChildren')(left)).toBe(selected);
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
  loadFieldNodeAtMount(root, value, WriteOption.Overwrite);
  const { values } = root.__childrenByName__!;
  getCommittedDeclarationKey(values);
  resetFieldNodeSubtree(values, WriteOption.Overwrite);
  const runtime = root.runtime;
  resetFieldNodeForm(root, value, WriteOption.Overwrite);
  expect(root.runtime).toBe(runtime);
  disposeFieldNodeTree(root);
});
