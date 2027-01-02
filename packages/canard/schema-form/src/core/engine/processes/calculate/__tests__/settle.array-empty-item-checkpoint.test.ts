import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** The first item's value selects the item declaration for the whole array. */
const schema: BlueprintSchema = {
  type: 'object',
  properties: {
    asObject: { type: 'boolean', controls: { derived: '!(../list/0 > 0)' } },
    list: {
      type: 'array',
      allOf: [
        {
          controls: { active: '#/asObject' },
          items: { type: 'object', properties: { label: { type: 'string' } } },
        },
        {
          controls: { active: '#/asObject === false' },
          items: { type: 'number' },
        },
      ],
    },
  },
};

it.each([
  [
    'the item',
    (tree: ReturnType<typeof mountPublicTree>) =>
      tree.at('/list/0').setValue(undefined),
  ],
  [
    'the array',
    (tree: ReturnType<typeof mountPublicTree>) =>
      tree.at('/list').setValue([undefined, 13]),
  ],
] as const)(
  'clears an unread source held by an object item when writing to %s',
  (_target, clear) => {
    const tree = mountPublicTree(schema, { list: [12, 13] });
    expect(tree.at('/list/0').type).toBe('object');

    clear(tree);

    const item = tree.at('/list/0');
    expect(item.type).toBe('object');
    expect(item.source).toBeUndefined();
    expect(item.value).toBeUndefined();
    expect(item.isMisfit).toBe(false);
  },
);

it('holds a newly installed position beyond the previous extent', () => {
  const tree = mountPublicTree(
    { type: 'array', items: { type: 'number' } },
    [12, 13],
  );
  tree.root.setValue([12, 13, undefined]);

  const item = tree.at('/2');
  expect(item.source).toBeUndefined();
  expect(item.value).toBeUndefined();
  expect(item.isMisfit).toBe(false);
});
