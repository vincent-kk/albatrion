import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { blueprint } from '@/schema-form/core/engine/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';
import { PathKeyedSet } from '@/schema-form/core/engine/utils/pathIndex/PathKeyedSet';
import { fieldNodeFactory } from '@/schema-form/core/surface';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../entries';
import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';

/** Create a runtime surface tree for commit-scoped getter checks. */
const createSurfaceTree = (schema: BlueprintSchema) =>
  fieldNodeFactory(blueprint(schema), {
    context: {},
    diagnostics: { status: 'stable' },
    loadSnapshot: undefined,

    misfitPaths: new PathKeyedSet(),
  });

// filid:contract settle-state-keys
describe('settled controls', () => {
  it('CONTROLS-082 readOnly OR keeps a true parent item over own false', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['field'], controls: { readOnly: true } }],
      },
      properties: { field: { type: 'string', controls: { readOnly: false } } },
    });
    loadFieldNodeAtMount(root, { field: 'a' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.field?.isReadOnly).toBe(true);
  });

  it('CONTROLS-082 disabled OR keeps a true own key over parent false', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['field'], controls: { disabled: false } }],
      },
      properties: { field: { type: 'string', controls: { disabled: true } } },
    });
    loadFieldNodeAtMount(root, { field: 'a' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.field?.isDisabled).toBe(true);
  });

  it('CONTROLS-082 visible AND combines false across declaration positions', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['field'], controls: { visible: false } }],
      },
      properties: { field: { type: 'string', controls: { visible: true } } },
    });
    loadFieldNodeAtMount(root, { field: 'a' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.field?.isVisible).toBe(false);
  });

  it('CONTROLS-082 standard readOnly is OR merged with controls', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        field: {
          type: 'string',
          readOnly: true,
          controls: { readOnly: false },
        },
      },
    });
    loadFieldNodeAtMount(root, { field: 'a' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.field?.isReadOnly).toBe(true);
  });

  it('CONTROLS-073 fields entry expression uses its host for every target', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['a', 'b'], controls: { disabled: './lock' } }],
      },
      properties: {
        lock: { type: 'boolean' },
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(
      root,
      { lock: true, a: 'a', b: 'b' },
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.a?.isDisabled).toBe(true);
    expect(root.__childrenByName__?.b?.isDisabled).toBe(true);
  });

  it('state key expressions follow a later dependency change', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['target'], controls: { disabled: './flag' } }],
      },
      properties: {
        flag: { type: 'boolean' },
        target: { type: 'string', controls: { visible: '../flag' } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: false, target: 't' },
      WriteOption.Overwrite,
    );
    expect([
      root.__childrenByName__?.target?.isVisible,
      root.__childrenByName__?.target?.isDisabled,
    ]).toEqual([false, false]);
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect([
      root.__childrenByName__?.target?.isVisible,
      root.__childrenByName__?.target?.isDisabled,
    ]).toEqual([true, true]);
  });

  it('fragment visible follows its dependency but ignores an unrelated leaf write', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        x: { type: 'boolean' },
        unrelated: { type: 'string' },
      },
      allOf: [
        {
          controls: { visible: '../x' },
          properties: {
            child: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { x: false, unrelated: 'a', child: 'c' },
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.child?.isVisible).toBe(false);
    writeFieldNode(
      root.__childrenByName__!.x,
      true,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.child?.isVisible).toBe(true);
    writeFieldNode(
      root.__childrenByName__!.unrelated,
      'b',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.child?.isVisible).toBe(true);
  });

  it('state keys visit no fragment children for an unrelated leaf write', () => {
    const allOf = Array.from({ length: 64 }, (_, index) => ({
      controls: { visible: true },
      properties: { [`fragment${index}`]: { type: 'string' as const } },
    }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        unrelated: { type: 'string' },
      },
      allOf,
    });
    loadFieldNodeAtMount(
      root,
      {
        unrelated: 'a',
        ...Object.fromEntries(
          allOf.map((_, index) => [`fragment${index}`, 'value']),
        ),
      },
      WriteOption.Overwrite,
    );
    let publishedChildren = 0;
    for (let index = 0; index < allOf.length; index += 1) {
      const child = root.__childrenByName__?.[`fragment${index}`];
      expect(child).toBeDefined();
      let visible = child!.isVisible;
      Object.defineProperty(child, 'visible', {
        configurable: true,
        get: () => visible,
        set: (value: boolean) => {
          publishedChildren += 1;
          visible = value;
        },
      });
    }
    writeFieldNode(
      root.__childrenByName__!.unrelated,
      'b',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(publishedChildren).toBe(0);
  });

  it('CONTROLS-042 fragment scope reaches only directly declared children', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        outside: { type: 'string' },
      },
      allOf: [
        {
          controls: { visible: false },
          properties: {
            inside: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { inside: 'i', outside: 'o' },
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.inside?.isVisible).toBe(false);
    expect(root.__childrenByName__?.outside?.isVisible).toBe(true);
  });

  it('CONTROLS-045 no root inheritance keeps root state local', () => {
    const { root } = createTestTree({
      type: 'object',
      readOnly: true,
      controls: { disabled: true, visible: false },
      properties: {
        child: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { child: 'c' }, WriteOption.Overwrite);
    expect([root.isReadOnly, root.isDisabled, root.isVisible]).toEqual([
      true,
      true,
      false,
    ]);
    expect([
      root.__childrenByName__?.child?.isReadOnly,
      root.__childrenByName__?.child?.isDisabled,
      root.__childrenByName__?.child?.isVisible,
    ]).toEqual([false, false, true]);
  });

  it('CONTROLS-083 locked writes still apply caller and derived values', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: {
          type: 'string',
          controls: {
            readOnly: true,
            disabled: true,
            derived: '../source',
          },
        },
      },
    });
    loadFieldNodeAtMount(root, { source: 'a' }, WriteOption.Overwrite);
    expect([
      root.__childrenByName__?.target?.isReadOnly,
      root.__childrenByName__?.target?.isDisabled,
    ]).toEqual([true, true]);
    expect(root.__childrenByName__?.target?.source).toBe('a');
    writeFieldNode(
      root.__childrenByName__!.target,
      'manual',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('manual');
    writeFieldNode(
      root.__childrenByName__!['source'],
      'b',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('b');
  });

  it('28C-07 watchValues reads effective watch paths and memoizes a commit; CONTROLS-019 a single-string watch is not a watch', () => {
    const root = createSurfaceTree({
      type: 'object',
      $defs: {
        watched: { type: 'string', controls: { watch: ['../second'] } },
      },
      properties: {
        first: { type: 'string' },
        second: { type: 'string' },
        target: { $ref: '#/$defs/watched', controls: { watch: ['../first'] } },
        single: { type: 'string', controls: { watch: '../first' } },
      },
    });
    root.setValue({ first: 'a', second: 'b', target: 't' });
    const target = root.find('/target');
    expect(target?.watchValues).toEqual(['b']);
    expect(target?.watchValues).toBe(target?.watchValues);
    expect(root.find('/single')?.watchValues).toEqual([]);
    root.find('/second')?.setValue('c');
    expect(target?.watchValues).toEqual(['c']);
  });

  it('LANDING-137 watchValues omitEmpty sees an omitted empty string', () => {
    const root = createSurfaceTree({
      type: 'object',
      properties: {
        source: { type: 'string', options: { omitEmpty: true } },
        target: { type: 'string', controls: { watch: ['../source'] } },
      },
    });
    root.setValue({ source: '', target: 't' });
    expect(root.find('/source')?.value).toBe('');
    expect(root.find('/target')?.watchValues).toEqual([undefined]);
  });

  it('28C-02 detached frozen retains state reads after an ancestor changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        shown: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../shown' },
          properties: {
            child: {
              type: 'string',
              controls: {
                visible: '!#/shown',
                readOnly: '#/shown',
                disabled: '#/shown',
              },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { shown: true, branch: { child: 'c' } },
      WriteOption.Overwrite,
    );
    const child = root.__childrenByName__!.branch.__childrenByName__!.child;
    writeFieldNode(
      root.__childrenByName__!.shown,
      false,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(child.isDetached).toBe(true);
    expect([child.isVisible, child.isReadOnly, child.isDisabled]).toEqual([
      false,
      true,
      true,
    ]);
    expect(child.__detachedReads__).toMatchObject({
      isVisible: false,
      isReadOnly: true,
      isDisabled: true,
    });
  });

  it('28C-02 detached frozen retains watchValues from its last live commit', () => {
    const root = createSurfaceTree({
      type: 'object',
      properties: {
        shown: { type: 'boolean' },
        source: { type: 'string' },
        target: {
          type: 'string',
          controls: {
            active: '../shown',
            watch: ['../source'],
          },
        },
      },
    });
    root.setValue({ shown: true, source: 'old', target: 't' });
    const target = root.find('/target');
    root.setValue({ shown: false, source: 'new', target: 't' });
    expect(target?.isActive).toBe(false);
    expect(target?.watchValues).toEqual(['old']);
    expect(target?.watchValues).toBe(target?.watchValues);
  });
});
