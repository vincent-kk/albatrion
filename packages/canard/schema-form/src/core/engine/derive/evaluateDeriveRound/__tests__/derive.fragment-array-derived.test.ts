import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { FieldNodeState } from '@/schema-form/core/engine/types/state';

import { createFragmentArrayTree } from '../../__tests__/fixtures/createFragmentArrayTree';

// filid:contract derive-fragment-array-derived
describe('CONTROLS-077 fragment derived array targets', () => {
  it('keeps the stored items when a fragment formula is on the array host', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree('derived');
    expect(list.value).toEqual(['a', 'b', 'c']);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['a', 'b', 'c']);
  });

  it('keeps tuple and additional item values through a change in the host formula input', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree(
      'derived',
      { items: [{ type: 'string' }], additionalItems: { type: 'string' } },
      { items: [{ type: 'string' }], additionalItems: { type: 'string' } },
    );
    expect(list.value).toEqual(['a', 'b', 'c']);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['a', 'b', 'c']);
  });

  it('keeps values in legacy tuple slots and additional items', () => {
    /** Public array occurrence addressed by the fragment. */
    const { list } = createFragmentArrayTree(
      'derived',
      { items: [{ type: 'string' }, { type: 'string' }] },
      {
        items: [{ type: 'string' }, { type: 'string' }],
        additionalItems: { type: 'string' },
      },
    );
    expect(list.value).toEqual(['a', 'b', 'c']);
  });

  it('keeps prefix item and list tail values when the host input changes', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list } = createFragmentArrayTree(
      'derived',
      { prefixItems: [{ type: 'string' }, { type: 'string' }] },
      {
        prefixItems: [{ type: 'string' }, { type: 'string' }],
        items: { type: 'string' },
      },
    );
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['a', 'b', 'c']);
  });

  it('keeps the item sources of each nested array when a host input changes', () => {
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
              { items: { type: 'string' }, controls: { derived: '../source' } },
            ],
          },
        },
      },
    });
    root.setValue([
      { source: 'A', list: ['a', 'b'] },
      { source: 'B', list: ['c', 'd'] },
    ]);
    expect(root.find('/0/list')?.value).toEqual(['a', 'b']);
    expect(root.find('/1/list')?.value).toEqual(['c', 'd']);
    root.find('/1/source')?.setValue('C');
    expect(root.find('/0/list')?.value).toEqual(['a', 'b']);
    expect(root.find('/1/list')?.value).toEqual(['c', 'd']);
  });

  it('push keeps both the edited item and the newly supplied value', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list, runtime } = createFragmentArrayTree('derived');
    root.find('/list/0')?.setValue('manual');
    list.push('new');
    expect(list.value).toEqual(['manual', 'b', 'c', 'new']);
    expect(runtime.committedRuleValues?.size).toBe(4);
  });

  it('remove keeps the surviving item sources when the host input changes', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list, runtime } = createFragmentArrayTree('derived');
    /** Retained reference used to observe a removed item after detachment. */
    const retired = root.find('/list/1');
    /** Last committed value that a detached item must retain. */
    const retiredValue = retired?.value;
    /** Committed item identities before removal and survivor rekeying. */
    const oldKeys = [...(runtime.committedRuleValues?.keys() ?? [])];
    list.remove(1);
    expect(runtime.committedRuleValues?.size).toBe(2);
    expect(
      oldKeys.filter((key) => runtime.committedRuleValues?.has(key)),
    ).toHaveLength(1);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['a', 'c']);
    expect(retired?.value).toBe(retiredValue);
  });

  it('keeps the item sources through fragment reselection', () => {
    /** Mounted tree and public operations for this rule scenario. */
    const { root, list, runtime } = createFragmentArrayTree('derived');
    root.find('/enabled')?.setValue(false);
    expect(runtime.committedRuleValues?.size).toBe(0);
    root.find('/source')?.setValue('B');
    expect(list.value).toEqual(['a', 'b', 'c']);
    for (const child of list.children ?? [])
      child.setState({
        [FieldNodeState.Edited]: true,
        [FieldNodeState.Touched]: true,
      });
    /** Shared identities must survive selection without taking a new edge. */
    const retained = [...(list.children ?? [])];
    root.find('/enabled')?.setValue(true);
    expect(list.children).toEqual(retained);
    expect(list.value).toEqual(['a', 'b', 'c']);
    expect(runtime.committedRuleValues?.size).toBe(3);
    expect(runtime.settlementTrace).toBeDefined();
    expect(
      runtime.settlementTrace?.rounds
        .flat()
        .filter((entry) => entry.kind === 'derived'),
    ).toEqual([]);
    for (const child of list.children ?? [])
      expect(child.state).toMatchObject({
        [FieldNodeState.Edited]: true,
        [FieldNodeState.Touched]: true,
      });
    root.find('/source')?.setValue('C');
    expect(list.value).toEqual(['a', 'b', 'c']);
  });

  it('FRAGMENT-050 keeps the value pushed after selecting the array fragment', () => {
    /** Stable base items remain mounted while the fragment is deselected. */
    const { root, list, runtime } = createFragmentArrayTree('derived');
    root.find('/enabled')?.setValue(false);
    root.find('/source')?.setValue('B');
    root.batch(() => {
      root.find('/enabled')?.setValue(true);
      list.push('new');
    });
    expect(list.value).toEqual(['a', 'b', 'c', 'new']);
    expect(root.find('/list/3')?.value).toBe('new');
    expect(runtime.committedRuleValues?.size).toBe(4);
  });

  it('CONTROLS-077 keeps each item node own derived rule above competing fragments', () => {
    /** Distinct host and item expressions compete for every item target. */
    const { root, list } = createFragmentArrayTree(
      'derived',
      { items: { type: 'string' } },
      {
        items: {
          type: 'string',
          controls: { derived: '../../source + "-node"' },
        },
      },
    );
    expect(list.value).toEqual(['A-node', 'A-node', 'A-node']);
    root.find('/source')?.setValue('B');
    for (const child of list.children ?? []) expect(child.value).toBe('B-node');
  });

  it('CONTROLS-077 keeps shared item values across two host formulas', () => {
    /** Both fragments declare every item and read the same changing source. */
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        list: {
          type: 'array',
          allOf: [
            {
              items: { type: 'string' },
              controls: { derived: '../source + "-first"' },
            },
            {
              items: { type: 'string' },
              controls: { derived: '../source + "-last"' },
            },
          ],
        },
      },
    });
    root.setValue({ source: 'A', list: ['a', 'b', 'c'] });
    expect(root.find('/list')?.value).toEqual(['a', 'b', 'c']);
    root.find('/source')?.setValue('B');
    for (const [index, value] of ['a', 'b', 'c'].entries())
      expect(root.find('/list/' + index)?.value).toBe(value);
  });
});
