import { describe, expect, it } from 'vitest';

import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { createUnionFoldTree } from './fixtures/createUnionFoldTree';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

describe('union fold pending exits and retained source', () => {
  it.each([
    {
      from: 'left',
      to: 'right',
      first: 17,
      second: true,
      own: 'union:3',
      other: 'union:5',
    },
    {
      from: 'right',
      to: 'left',
      first: true,
      second: 29,
      own: 'union:5',
      other: 'union:3',
    },
  ])(
    'reads the same stored source when switching $from and $to',
    ({ from, to, first, second, own, other }) => {
      const { root } = createUnionFoldTree();
      loadFieldNodeAtMount(
        root,
        { [from]: true, [to]: false, shared: first },
        WriteOption.Overwrite,
      );
      writeFieldNode(
        root,
        { [from]: false, [to]: true },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      );
      expect(root.__childrenByName__?.shared?.source).toBe(first);
      expect(readRetainedSlotSource(root, '/shared', own)).toBeUndefined();
      writeFieldNode(
        root.__childrenByName__!.shared,
        second,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      writeFieldNode(
        root,
        { [from]: true, [to]: false },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      );
      expect(root.__childrenByName__?.shared?.source).toBe(second);
      expect(readRetainedSlotSource(root, '/shared', other)).toBeUndefined();
      writeFieldNode(
        root,
        { [from]: false, [to]: true },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      );
      expect(root.__childrenByName__?.shared?.source).toBe(second);
      expect(root.runtime.diagnostics.status).toBe('stable');
    },
  );

  it.each([
    { from: 'left', to: 'right', first: 17, second: true },
    { from: 'right', to: 'left', first: true, second: 29 },
  ])(
    'reads the same stored source when the discriminator switches $from and $to',
    ({ from, to, first, second }) => {
      const { root } = createUnionFoldTree({ discriminator: true });
      loadFieldNodeAtMount(
        root,
        { tag: from, shared: first },
        WriteOption.Overwrite,
      );
      const original = root.__childrenByName__!.shared.blueprintNode;
      writeFieldNode(
        root.__childrenByName__!.tag,
        to,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.__childrenByName__?.shared?.blueprintNode).not.toBe(original);
      expect(root.__childrenByName__?.shared?.source).toBe(first);
      writeFieldNode(
        root.__childrenByName__!.shared,
        second,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      writeFieldNode(
        root.__childrenByName__!.tag,
        from,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.__childrenByName__?.shared?.source).toBe(second);
      writeFieldNode(
        root.__childrenByName__!.tag,
        to,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.__childrenByName__?.shared?.source).toBe(second);
      expect(root.runtime.diagnostics.status).toBe('stable');
    },
  );

  it('accepts a held write after the accepted types of its union change', () => {
    const { root } = createUnionFoldTree();
    loadFieldNodeAtMount(
      root,
      { left: true, right: false, shared: 17 },
      WriteOption.Overwrite,
    );
    const held = root.__childrenByName__!.shared;
    writeFieldNode(
      root,
      { left: false, right: true },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(held.isDetached).toBe(false);
    writeFieldNode(
      held,
      31,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.shared?.source).toBe(31);
    expect(readRetainedSlotSource(root, '/shared', 'union:3')).toBeUndefined();
    writeFieldNode(
      root,
      { left: true, right: false },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.__childrenByName__?.shared?.source).toBe(31);
  });
});
