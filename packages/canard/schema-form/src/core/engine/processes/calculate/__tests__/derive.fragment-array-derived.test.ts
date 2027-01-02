import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';

import { createFragmentArrayTree } from './fixtures/createFragmentArrayTree';

/** CONTROLS-077 assigns a fragment's controls to its host. Each row reads the sibling of its list. */
const item = { type: 'string', controls: { derived: '../../source' } };

// filid:contract derive-fragment-array-derived
describe('CONTROLS-077 fragment derived array targets', () => {
  it('derives every item from the formula in the fragment items', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree({ items: item });
    expect(list.value).toEqual(['A', 'A', 'A']);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['B', 'B', 'B']);
  });

  it('derives tuple and additional items through a change in the host formula input', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree(
      { items: [item], additionalItems: item },
      { items: [{ type: 'string' }], additionalItems: { type: 'string' } },
    );
    expect(list.value).toEqual(['A', 'A', 'A']);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['B', 'B', 'B']);
  });

  it('derives legacy tuple slots and keeps additional items the fragment does not declare', () => {
    /** Public array occurrence addressed by the fragment. */
    const { list } = createFragmentArrayTree(
      { items: [item, item] },
      {
        items: [{ type: 'string' }, { type: 'string' }],
        additionalItems: { type: 'string' },
      },
    );
    expect(list.value).toEqual(['A', 'A', 'c']);
  });

  it('derives prefix items and keeps the list tail the fragment does not declare when the host input changes', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree(
      { prefixItems: [item, item] },
      {
        prefixItems: [{ type: 'string' }, { type: 'string' }],
        items: { type: 'string' },
      },
    );
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['B', 'B', 'c']);
  });

  it('derives the items of each nested array from its own host input', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root } = makeFieldNodeTree({
      type: 'array',
      items: {
        type: 'object',
        properties: {
          source: { type: 'string' },
          list: {
            type: 'array',
            allOf: [
              { items: { type: 'string', controls: { derived: '../../source' } } },
            ],
          },
        },
      },
    });
    root.setValue([
      { source: 'A', list: ['a', 'b'] },
      { source: 'B', list: ['c', 'd'] },
    ]);
    expect(root.find('/0/list')?.value).toEqual(['A', 'A']);
    expect(root.find('/1/list')?.value).toEqual(['B', 'B']);
    root.find('/1/source')?.setValue('C');
    expect(root.find('/0/list')?.value).toEqual(['A', 'A']);
    expect(root.find('/1/list')?.value).toEqual(['C', 'C']);
  });

  it('push keeps the edited item and derives the newly appeared item', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree({ items: item });
    root.find('/list/0')?.setValue('manual');
    list.push('new');
    expect(list.value).toEqual(['manual', 'A', 'A', 'A']);
  });

  it('remove derives the surviving items when the host input changes', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree({ items: item });
    /** Retained reference used to observe a removed item after detachment. */
    const retired = root.find('/list/1');
    /** Last committed value that a detached item must retain. */
    const retiredValue = retired?.value;
    list.remove(1);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['B', 'B']);
    expect(retired?.value).toBe(retiredValue);
  });

  it('derives the items again when the fragment is reselected', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree({ items: item });
    root.find('/enabled')?.setValue(false);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['A', 'A', 'A']);
    for (const child of list.children ?? [])
      child.setState({
        [FieldNodeState.Edited]: true,
        [FieldNodeState.Touched]: true,
      });
    /** Shared identities must survive selection without taking a new edge. */
    const retained = [...(list.children ?? [])];
    root.find('/enabled')?.setValue(true);
    expect(list.children).toEqual(retained);
    expect(list.value).toEqual(['B', 'B', 'B']);
    for (const child of list.children ?? [])
      expect(child.state).toMatchObject({
        [FieldNodeState.Edited]: true,
        [FieldNodeState.Touched]: true,
      });
    root.find('/source')?.setValue('C');
    expect(list.value).toEqual(['C', 'C', 'C']);
  });

  it('FRAGMENT-050 derives the value pushed after selecting the array fragment', () => {
    /** Stable base items remain mounted while the fragment is deselected. */
    const { root, list } = createFragmentArrayTree({ items: item });
    root.find('/enabled')?.setValue(false);
    root.find('/source')?.setValue('B');
    root.batch(() => {
      root.find('/enabled')?.setValue(true);
      list.push('new');
    });
    expect(list.value).toEqual(['B', 'B', 'B', 'B']);
    expect(root.find('/list/3')?.value).toBe('B');
  });

  it('CONTROLS-077 lets the later fragment rule decide over each item node own derived rule', () => {
    /** Distinct base and fragment expressions compete for every item target. */
    const { root, list } = createFragmentArrayTree(
      { items: item },
      {
        items: {
          type: 'string',
          controls: { derived: '../../source + "-node"' },
        },
      },
    );
    expect(list.value).toEqual(['A', 'A', 'A']);
    root.find('/source')?.setValue('B');
    for (const child of list.children ?? []) expect(child.value).toBe('B');
  });

  it('CONTROLS-077 lets the later of two item formulas decide every item', () => {
    /** Both fragments declare every item and read the same changing source. */
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        list: {
          type: 'array',
          allOf: [
            {
              items: { type: 'string', controls: { derived: '../../source + "-first"' } },
            },
            {
              items: { type: 'string', controls: { derived: '../../source + "-last"' } },
            },
          ],
        },
      },
    });
    root.setValue({ source: 'A', list: ['a', 'b', 'c'] });
    expect(root.find('/list')?.value).toEqual(['A-last', 'A-last', 'A-last']);
    root.find('/source')?.setValue('B');
    for (const index of [0, 1, 2])
      expect(root.find('/list/' + index)?.value).toBe('B-last');
  });
});
