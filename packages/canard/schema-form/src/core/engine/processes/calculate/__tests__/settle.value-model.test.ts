import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeSubtreeReset as resetFieldNodeSubtree,
} from '../processes/translate';
import { collectRetainedSlotSources } from './fixtures/collectRetainedSlotSources';
import { compareSelectedFieldHistory } from './fixtures/compareSelectedFieldHistory';
import { observeRefreshPaths } from './fixtures/observeRefreshPaths';
import { readInactiveValuesAt } from './fixtures/readInactiveValuesAt';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';
import { sourceAt } from './fixtures/sourceAt';

// filid:contract settle-write-value-model
describe('per-node branch sources', () => {
  it('39C-01 admits declared children at rejected null and scalar object hosts', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        kind: { type: 'string' as const },
      },
      allOf: [
        {
          controls: { active: './kind === "cat"' },
          properties: { meow: { type: 'boolean' as const, default: true } },
        },
      ],
    };
    const nullTree = createTestTree(schema).root;
    loadFieldNodeAtMount(nullTree, null);
    expect(nullTree.__outputValue__).toBeUndefined();
    expect(nullTree.__childrenByName__?.kind?.path).toBe('/kind');
    expect(nullTree.__childrenByName__?.meow).toBeUndefined();
    const scalarTree = createTestTree(schema).root;
    loadFieldNodeAtMount(scalarTree, 17);
    expect(scalarTree.__outputValue__).toBeUndefined();
    expect(scalarTree.__childrenByName__?.kind?.path).toBe('/kind');
    expect(scalarTree.__childrenByName__?.meow).toBeUndefined();
    const catTree = createTestTree(schema).root;
    loadFieldNodeAtMount(catTree, { kind: 'cat' });
    expect(catTree.__outputValue__).toEqual({ kind: 'cat', meow: true });
  });

  it('39C-01 keeps a nullable object null and omits a rejected child null', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        user: {
          type: ['object', 'null'],
          properties: {
            note: { type: 'string' },
          },
        },
        target: {
          type: 'object',
          properties: {
            note: { type: 'string' },
            reason: { type: 'string', default: 'because' },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, {
      user: null,
      target: {
        note: 'typed',
        reason: 'edited',
      },
    });
    expect(root.__outputValue__).toEqual({
      user: null,
      target: {
        note: 'typed',
        reason: 'edited',
      },
    });
    writeFieldNode(
      root,
      { user: null, target: null },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ user: null });
    expect(
      root.__childrenByName__?.target?.__childrenByName__?.note?.source,
    ).toBeUndefined();
  });
  it('VALUE-002/004 keeps opaque keys in the object source across writes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { a: 'x', z: 1 });
    writeFieldNode(
      root.__childrenByName__!.a,
      'y',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.source).toEqual({ z: 1 });
    expect(root.extras).toEqual({ z: 1 });
    expect(sourceAt(root, '/a')).toBe('y');
    writeFieldNode(
      root,
      { a: 'y', z: 1 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { a: 'y' },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.source).toEqual({ z: 1 });
    expect(root.extras).toEqual({ z: 1 });
  });

  it('E16/WRITE-018/O1 preserves extra key order and an equal write reference', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'number' },
      },
    });
    loadFieldNodeAtMount(root, { z: 1, a: 2, m: 3 });
    writeFieldNode(
      root,
      { q: 4 },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    writeFieldNode(
      root,
      { z: 9 },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(Object.keys(root.extras ?? {})).toEqual(['z', 'm', 'q']);
    expect(Object.keys(root.__outputValue__ ?? {})).toEqual([
      'a',
      'z',
      'm',
      'q',
    ]);
    const extras = root.extras;
    const refreshedPaths = observeRefreshPaths(root);
    writeFieldNode(
      root,
      root.__outputValue__,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.extras).toBe(extras);
    expect(refreshedPaths()).toHaveLength(0);
  });

  it('WRITE-079/O6/26C-14 keeps a Merge into an inactive host apart from its kept source without mutating V', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        g: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
            deep: {
              type: 'object',
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
              },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, {
      flag: true,
      g: { leaf: 'a', deep: { x: 1, y: 2 }, e: 1 },
    });
    const old = root.__childrenByName__!.g;
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const input = Object.freeze({
      g: Object.freeze({ deep: Object.freeze({ x: 2 }), f: 3 }),
    });
    writeFieldNode(
      root,
      input,
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.__outputValue__).toEqual({
      flag: false,
      g: { deep: { x: 2 }, f: 3 },
    });
    expect(sourceAt(root, '/g/leaf', 'string')).toBe('a');
    expect(sourceAt(root, '/g/deep/x', 'number')).toBe(1);
    expect(sourceAt(root, '/g/deep/y', 'number')).toBe(2);
    writeFieldNode(
      old,
      { deep: { x: 2 }, f: 3 },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(input.g.deep.x).toBe(2);
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({
      flag: true,
      g: { leaf: 'a', deep: { x: 1, y: 2 }, e: 1 },
    });
  });

  it('VALUE-031 keeps untouched off-child latents through sibling Merge and reentry', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        show: { type: 'boolean' },
        a: { type: 'string' },
        g: {
          type: 'object',
          controls: { active: '../on' },
          properties: {
            secret: { type: 'string', controls: { active: '#/show' } },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, {
      on: true,
      show: true,
      a: 'x',
      g: { secret: 'S' },
    });
    writeFieldNode(
      root.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.on,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { a: 'y' },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(sourceAt(root, '/g/secret', 'string')).toBe('S');
    writeFieldNode(
      root.__childrenByName__!.on,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.show,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(sourceAt(root, '/g/secret')).toBe('S');
  });

  it('WRITE-091 gives a current Merge key priority over an old latent', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: { type: 'string', controls: { active: '../flag' } },
      },
    });
    loadFieldNodeAtMount(root, { flag: true, secret: 'old' });
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { flag: true, secret: 'new' },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(sourceAt(root, '/secret')).toBe('new');
    writeFieldNode(
      root,
      { flag: false },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(sourceAt(root, '/secret', 'string')).toBeUndefined();
  });

  it('WRITE-015 retains an exiting host and its child sources', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        g: {
          type: 'object',
          controls: { active: '../flag' },
          properties: { leaf: { type: 'string' } },
        },
      },
    });
    loadFieldNodeAtMount(root, { flag: true, g: { leaf: 'L', z: 1 } });
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(sourceAt(root, '/g/leaf', 'string')).toBe('L');
    expect(readRetainedSlotSource(root, '/g', 'object')).toMatchObject({
      z: 1,
    });
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({
      flag: true,
      g: { leaf: 'L', z: 1 },
    });
  });

  it('SETTLE-005/011 refills a group a whole write emptied when the group reappears', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        t: { type: 'boolean' },
        a: {
          type: 'number',
          default: 1,
          controls: { active: '../t === true' },
        },
        c: { type: 'number', default: 2, controls: { active: '../a === 1' } },
        g: {
          type: 'object',
          default: { leaf: 'D' },
          controls: { active: '../a !== 1 || ../c === 2' },
          properties: { leaf: { type: 'string' } },
        },
        x: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { x: 'steady' });
    expect(() =>
      writeFieldNode(
        root,
        { t: true, x: 0 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).not.toThrow();
    expect(root.runtime.diagnostics).toMatchObject({ status: 'stable' });
    expect(sourceAt(root, '/g/leaf', 'string')).toBe('D');
    expect(
      collectRetainedSlotSources(root)
        .map((entry) => entry.source)
        .some((value) => typeof value === 'string' && value === 'D'),
    ).toBe(false);
  });

  it('keeps a null object when a write from the root clears its absent child', () => {
    compareSelectedFieldHistory(
      {
        type: 'object',
        properties: {
          user: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              sibling: { type: 'string', default: 'D' },
            },
          },
        },
      },
      [
        { kind: 'load', value: { user: null } },
        { path: '/user/name', value: undefined },
      ],
    );
  });

  it('WRITE-013/Q1 fills the sibling when a rejected object source first admits it', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            sibling: { type: 'string', default: 'D' },
          },
        },
      },
    });
    writeFieldNode(
      root,
      { user: null },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const user = root.__childrenByName__!.user;
    expect(user.source).toEqual({});
    expect(user.__childrenByName__?.name).toEqual(
      expect.objectContaining({ source: undefined }),
    );
    writeFieldNode(
      user,
      {},
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(user.source).toEqual({});
    writeFieldNode(
      user,
      { z: 1 },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(user.source).toEqual({ z: 1 });
    expect(user.extras).toEqual({ z: 1 });
    writeFieldNode(
      user.__childrenByName__!.name,
      'N',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(user.source).toEqual({ z: 1 });
    expect(user.__childrenByName__?.sibling?.source).toBe('D');
    expect(root.__outputValue__).toEqual({
      user: { name: 'N', sibling: 'D', z: 1 },
    });
  });

  it('VALUE-025 keeps a changed leaf and does not revive an explicitly absent sibling', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        g: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string' },
            other: { type: 'string' },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, {
      flag: true,
      g: { leaf: 'a', other: 'b', z: 1 },
    });
    writeFieldNode(
      root.__childrenByName__!.g.__childrenByName__!.leaf,
      'new',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.g.__childrenByName__!.other,
      undefined,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.g?.__childrenByName__?.leaf?.source).toBe(
      'new',
    );
    expect(
      root.__childrenByName__?.g?.__childrenByName__?.other?.source,
    ).toBeUndefined();
    expect(root.__childrenByName__?.g?.extras).toEqual({ z: 1 });
  });

  it('TEST-069 lets a gate read an undeclared key from extras', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        visible: { type: 'string', controls: { active: '../mode === "on"' } },
      },
    });
    loadFieldNodeAtMount(root, { mode: 'on', visible: 'V' });
    expect(root.__childrenByName__?.visible?.source).toBe('V');
    writeFieldNode(
      root,
      {},
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.visible).toBeUndefined();
  });

  it('Q2/Q4 enumerates latent leaves beneath a path live as another kind', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './kind === "a"' },
          properties: {
            group: {
              type: 'object',
              properties: { leaf: { type: 'string' } },
            },
          },
        },
        {
          controls: { active: './kind === "b"' },
          properties: { group: { type: 'string' } },
        },
      ],
    });
    loadFieldNodeAtMount(root, { kind: 'a', group: { leaf: 'kept' } });
    writeFieldNode(
      root.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/group', 'object')).toBe(false);
    expect(readInactiveValuesAt(root, '')).toEqual([
      { path: '/group/leaf', value: 'kept' },
    ]);
  });

  it('Q3/WRITE-098 keeps the raw source of a number leaf through reentry', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        n: { type: 'number', controls: { active: '../flag' } },
      },
    });
    loadFieldNodeAtMount(root, { flag: false, n: '3' });
    expect(sourceAt(root, '/n', 'number')).toBe('3');
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(sourceAt(root, '/n')).toBe('3');
  });

  it('O4 allows finite recursive expansion with a distributed source', () => {
    const schema = {
      $defs: {
        Node: {
          type: 'object',
          properties: {
            hasChild: { type: 'boolean' },
            child: {
              $ref: '#/$defs/Node',
              controls: { active: '../hasChild === true' },
            },
          },
        },
      },
      $ref: '#/$defs/Node',
    };
    const { root } = createTestTree(schema);
    expect(() =>
      loadFieldNodeAtMount(root, {
        hasChild: true,
        child: { hasChild: false },
      }),
    ).not.toThrow();
    expect(
      root.__childrenByName__?.child?.__childrenByName__?.hasChild?.source,
    ).toBe(false);
    expect(root.runtime.diagnostics.exceededBudget).not.toBe('materialize');
  });

  it('WRITE-082 refills a latent child from its default after an overwrite omits it', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        g: {
          type: 'object',
          default: { leaf: 'D' },
          controls: { active: '../flag' },
          properties: { leaf: { type: 'string' } },
        },
      },
    });
    loadFieldNodeAtMount(root, { flag: false, g: { leaf: 'L' } });
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.g?.__childrenByName__?.leaf?.source).toBe(
      'L',
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { flag: true },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.g?.__childrenByName__?.leaf?.source).toBe(
      'D',
    );
  });

  it('VALUE-031 keeps the caller value when a node enters and exits in one settle', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        mode: { type: 'string', default: 'z', controls: { active: '../flag' } },
        secret: {
          type: 'string',
          controls: {
            active: '../flag && ../mode !== "z"',
          },
        },
      },
    });
    loadFieldNodeAtMount(root, { flag: false, secret: 'old' });
    writeFieldNode(
      root,
      { flag: true, secret: 'new' },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(sourceAt(root, '/secret', 'string')).toBe('new');
  });

  it('26C-14 OPEN-1 keeps a write to an inactive field apart from the kept source and its old handle', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        mode: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './mode === "object"' },
          properties: {
            item: {
              type: 'object',
              properties: { leaf: { type: 'string' } },
            },
          },
        },
        {
          controls: { active: './mode === "string"' },
          properties: { item: { type: 'string' } },
        },
      ],
    });
    loadFieldNodeAtMount(root, { mode: 'string', item: 'old' });
    const detachedString = root.__childrenByName__!.item;
    writeFieldNode(
      root.__childrenByName__!.mode,
      'off',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(sourceAt(root, '/item', 'string')).toBe('old');
    writeFieldNode(
      root,
      { item: { leaf: 'new' } },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(sourceAt(root, '/item/leaf', 'string')).toBeUndefined();
    expect(readRetainedSlotSource(root, '/item')).toBe('old');
    expect(root.__outputValue__).toEqual({
      mode: 'off',
      item: { leaf: 'new' },
    });
    expect(detachedString.isDetached).toBe(true);
    writeFieldNode(
      detachedString,
      'late',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/item')).toBe('old');
    expect(sourceAt(root, '/item/leaf', 'string')).toBeUndefined();
    expect(detachedString.source).toBe('old');
    writeFieldNode(
      root.__childrenByName__!.mode,
      'string',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ mode: 'string', item: 'old' });
  });

  it('26C-14 OPEN-2 keeps a wrong-kind latent host apart from leaf input written while it is inactive', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        g: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            leaf: { type: 'string', options: { omitEmpty: true } },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, { flag: false, g: null });
    writeFieldNode(
      root,
      { g: { leaf: '' } },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(readRetainedSlotSource(root, '/g', 'object')).toBeNull();
    expect(sourceAt(root, '/g/leaf', 'string')).toBeUndefined();
    expect(root.__outputValue__).toEqual({ flag: false, g: { leaf: '' } });
    writeFieldNode(
      root,
      { g: { leaf: 'shown' } },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(readRetainedSlotSource(root, '/g', 'object')).toBeNull();
    expect(sourceAt(root, '/g/leaf', 'string')).toBeUndefined();
    expect(root.__outputValue__).toEqual({ flag: false, g: { leaf: 'shown' } });
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ flag: true });
  });

  it('26C-14 OPEN-4 refills a field from its default when its owner reopens with a type that cannot read the kept source', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        mode: { type: 'string' },
        g: {
          type: 'object',
          default: { value: 'D' },
          controls: { active: '../flag' },
          allOf: [
            {
              controls: { active: '../mode === "string"' },
              properties: { value: { type: 'string' } },
            },
            {
              controls: { active: '../mode === "number"' },
              properties: { value: { type: 'number', default: 7 } },
            },
          ],
        },
      },
    });
    loadFieldNodeAtMount(root, {
      flag: true,
      mode: 'string',
      g: { value: 'old' },
    });
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.mode,
      'number',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(sourceAt(root, '/g/value', 'string')).toBe('old');
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.g?.__childrenByName__?.value?.source).toBe(
      7,
    );
    expect(readRetainedSlotSource(root, '/g/value', 'string')).toBeUndefined();
  });

  it('SETTLE-005 keeps a host fill for a child that exits mid-round', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        g: {
          type: 'object',
          default: { switch: true, secret: 'D' },
          controls: { active: '../flag' },
          properties: {
            switch: { type: 'boolean' },
            secret: {
              type: 'string',
              controls: { active: '../switch !== true' },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, { flag: false });
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.g?.__childrenByName__?.secret,
    ).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/g/secret', 'string')).toBe(true);
    expect(readRetainedSlotSource(root, '/g/secret', 'string')).toBe('D');
    writeFieldNode(
      root.__childrenByName__!.g.__childrenByName__!.switch,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.g?.__childrenByName__?.secret?.source).toBe(
      'D',
    );
  });

  it('EVENT-072 keeps sources of nodes a subtree reset moves out of the shape', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        box: { type: 'object', properties: { b: { type: 'boolean' } } },
        secret: { type: 'string', controls: { active: '../box/b === true' } },
        grp: {
          type: 'object',
          properties: { x: { type: 'string' } },
          controls: { active: '../box/b === true' },
        },
      },
    });
    loadFieldNodeAtMount(root, { box: {}, secret: 'held' });
    writeFieldNode(
      root.__childrenByName__!.box.__childrenByName__!.b,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.secret?.source).toBe('held');
    writeFieldNode(
      root.__childrenByName__!.grp.__childrenByName__!.x,
      'typed',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    resetFieldNodeSubtree(root.__childrenByName__!.box);
    expect(root.__childrenByName__?.secret).toBeUndefined();
    expect(root.__childrenByName__?.grp).toBeUndefined();
    expect(sourceAt(root, '/secret', 'string')).toBe('held');
    expect(readRetainedSlotSource(root, '/grp/x', 'string')).toBe('typed');
    writeFieldNode(
      root.__childrenByName__!.box.__childrenByName__!.b,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.secret?.source).toBe('held');
    expect(root.__childrenByName__?.grp?.__childrenByName__?.x?.source).toBe(
      'typed',
    );
  });
});
