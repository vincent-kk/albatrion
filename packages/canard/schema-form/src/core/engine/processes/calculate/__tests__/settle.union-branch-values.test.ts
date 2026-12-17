import { expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { SetValueOption } from '@/schema-form/core/surface';

import { mountPublicTree } from './fixtures/mountPublicTree';

/**
 * Select one of two authored definitions for the same data path.
 * @param left - Declaration selected by the left flag.
 * @param right - Declaration selected by the right flag.
 * @param clearOnExit - Whether the shared field discards its source when absent.
 * @returns A form whose active branch selects the public union type.
 */
function unionBranchSchema(
  left: BlueprintSchema,
  right: BlueprintSchema,
  clearOnExit = false,
): BlueprintSchema {
  return {
    type: 'object',
    properties: {
      left: { type: 'boolean' },
      right: { type: 'boolean' },
      tag: { type: 'string' },
      source: { type: 'string' },
      clear: { type: 'boolean' },
    },
    ...(clearOnExit
      ? {
          controls: {
            fields: [
              { targets: ['shared'], controls: { unsetOnInactive: true } },
            ],
          },
        }
      : {}),
    allOf: [
      {
        controls: { active: './left' },
        properties: { shared: left },
      },
      {
        controls: { active: './right' },
        properties: { shared: right },
      },
    ],
  };
}

it('publishes the formula result before and after switching the union branch', () => {
  const controls = { derived: '../source' };
  const tree = mountPublicTree(
    unionBranchSchema(
      { type: ['string', 'number'], controls },
      { type: ['string', 'boolean'], controls },
    ),
    { left: true, right: false, source: 'first' },
  );
  expect(tree.at('/shared').value).toBe('first');
  tree.root.setValue(
    { left: false, right: true, source: 'second' },
    SetValueOption.Merge,
  );
  expect(tree.at('/shared').value).toBe('second');
});

it('keeps the raw source while switching through a different union', () => {
  const tree = mountPublicTree(
    unionBranchSchema(
      { type: ['string', 'number'] },
      { type: ['string', 'boolean'] },
    ),
    { left: true, right: false, clear: false, shared: 17 },
  );
  tree.root.setValue({ left: false, right: true }, SetValueOption.Merge);
  const switched = tree.root.find('/shared');
  expect([switched?.source, switched?.value]).toEqual([17, '17']);
  tree.root.setValue({ left: true, right: false }, SetValueOption.Merge);
  expect(tree.at('/shared').value).toBe(17);
});

it('clears a union value when its shared declaration leaves', () => {
  const tree = mountPublicTree(
    unionBranchSchema(
      { type: ['string', 'number'] },
      { type: ['string', 'boolean'] },
      true,
    ),
    { left: true, right: false, clear: false, shared: 17 },
  );
  tree.root.setValue({ left: false, right: true }, SetValueOption.Merge);
  tree.root.setValue({ clear: true, shared: true }, SetValueOption.Merge);
  tree.root.setValue({ right: false }, SetValueOption.Merge);
  expect(tree.root.find('/shared')).toBeNull();
  tree.root.setValue({ left: true }, SetValueOption.Merge);
  expect(tree.root.outputValue).toEqual({
    left: true,
    right: false,
    clear: true,
  });
});

it('uses the union default selected after a sibling receives its default', () => {
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: { chooseLater: { type: 'boolean', default: true } },
      allOf: [
        {
          controls: { active: './chooseLater !== true' },
          properties: { shared: { type: ['string', 'number'], default: 17 } },
        },
        {
          controls: { active: './chooseLater === true' },
          properties: {
            shared: { type: ['string', 'boolean'], default: true },
          },
        },
      ],
    },
    {},
  );
  expect(tree.at('/shared').schemaType).toEqual(['string', 'boolean']);
  expect(tree.root.outputValue).toEqual({ chooseLater: true, shared: true });
});
