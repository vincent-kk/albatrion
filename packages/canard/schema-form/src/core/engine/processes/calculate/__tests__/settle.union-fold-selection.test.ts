import { afterEach, describe, expect, it, vi } from 'vitest';

import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { getBlueprintNodeIdentity } from '../../../foundations/utils/nodeIdentity/getBlueprintNodeIdentity';
import { settleFieldNodeMount } from '../processes/translate';
import { createUnionFoldTree } from './fixtures/createUnionFoldTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('same-name union fold selection', () => {
  it('mounts only the later fold without exhausting the host wheel', () => {
    const { root, blueprint } = createUnionFoldTree();
    expect(() =>
      settleFieldNodeMount(
        root,
        { left: false, right: true, shared: true },
        WriteOption.Overwrite,
      ),
    ).not.toThrow();
    const variants = blueprint.root.childEntries.filter(
      (entry) => entry.name === 'shared',
    );
    expect(root.__childrenByName__?.shared?.blueprintNode).toBe(
      variants[1].node,
    );
    expect(root.__childrenByName__?.shared?.source).toBe(true);
    expect(
      root.children?.filter((child) => child.name === 'shared'),
    ).toHaveLength(1);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it.each([
    { from: 'left', to: 'right', value: 7, index: 1 },
    { from: 'right', to: 'left', value: true, index: 0 },
  ])(
    'converges on an exclusive $from → $to switch and back',
    ({ from, to, value, index }) => {
      const { root, blueprint } = createUnionFoldTree();
      settleFieldNodeMount(
        root,
        { [from]: true, [to]: false, shared: value },
        WriteOption.Overwrite,
      );
      const original = root.__childrenByName__!.shared;
      expect(() =>
        writeSettlementFixture(
          root,
          { [from]: false, [to]: true },
          FieldNodeWriteKind.CallerPartial,
          WriteOption.Merge,
        ),
      ).not.toThrow();
      const variants = blueprint.root.childEntries.filter(
        (entry) => entry.name === 'shared',
      );
      expect(root.__childrenByName__?.shared?.blueprintNode).toBe(
        variants[index].node,
      );
      expect(root.__childrenByName__?.shared).toBe(original);
      expect(root.runtime.diagnostics.status).toBe('stable');
      expect(() =>
        writeSettlementFixture(
          root,
          { [from]: true, [to]: false },
          FieldNodeWriteKind.CallerPartial,
          WriteOption.Merge,
        ),
      ).not.toThrow();
      expect(root.__childrenByName__?.shared?.blueprintNode).toBe(
        original.blueprintNode,
      );
      expect(root.runtime.diagnostics.status).toBe('stable');
    },
  );

  it('FRAGMENT-049 keeps the field when its active type lists intersect', () => {
    const { root } = createUnionFoldTree();
    settleFieldNodeMount(
      root,
      { left: false, right: true, shared: true },
      WriteOption.Overwrite,
    );
    const later = root.__childrenByName__!.shared;
    let conflict: unknown;
    try {
      writeSettlementFixture(
        root,
        { left: true },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      );
    } catch (error) {
      conflict = error;
    }
    expect(conflict).toBeUndefined();
    expect(root.__childrenByName__?.shared?.blueprintNode.kind).toBe('union');
    expect(root.__childrenByName__?.shared).toBe(later);
    expect(
      root.children?.filter((child) => child.name === 'shared'),
    ).toHaveLength(1);
    expect(later.source).toBe(true);
  });

  it('shares string and nullable string but separates the string/number fold', () => {
    const { blueprint } = createUnionFoldTree({
      left: { type: 'string' },
      right: { type: ['string', 'null'] },
    });
    const shared = blueprint.root.childEntries.filter(
      (entry) => entry.name === 'shared',
    );
    expect(shared).toHaveLength(1);
    expect(shared[0].declarations).toHaveLength(2);
    expect(getBlueprintNodeIdentity(shared[0].node)).toBe('string');
    const different = createUnionFoldTree({
      left: { type: 'string' },
      right: { type: ['string', 'number'] },
    }).blueprint.root.childEntries.filter((entry) => entry.name === 'shared');
    expect(different).toHaveLength(2);
    expect(getBlueprintNodeIdentity(different[0].node)).toBe('string');
    expect(getBlueprintNodeIdentity(different[1].node)).toBe('union:3');
  });
});
