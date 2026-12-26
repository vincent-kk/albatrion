import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../../__tests__/step-reference/step';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

// filid:contract settle-gates
describe('settle gate calculation', () => {
  it('TEST-069 a throwing child condition commits input then records expression cause', () => {
    const schema = {
      type: 'object',
      properties: {
        child: { type: 'object', controls: { active: '@.user.enabled' } },
      },
    };
    const value = { child: { held: 1 } };
    const reference = step(schema, undefined, { path: '', value });
    const child = reference.readings.get('/child');
    expect(child).toMatchObject({
      isLive: false,
      keptSource: value.child,
      output: undefined,
    });
    const { root } = createTestTree(schema);
    expect(() =>
      writeFieldNode(
        root,
        value,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.ExpressionThrew,
        details: expect.objectContaining({
          schemaPath: '#/properties/child/controls/active',
        }),
      }),
    );
    expect(readRetainedSlotSource(root, '/child')).toEqual(child?.keptSource);
    expect(root.__childrenByName__?.child).toBeUndefined();
    expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
      commit: 1,
    });
  });

  it('TEST-069 expression guard commits input then records expression cause', () => {
    const { root } = createTestTree(
      {
        type: 'object',
        if: {},
        then: {
          properties: { guarded: { type: 'string' } },
        },
      },
      createTestValidator('throw'),
    );
    expect(() =>
      writeFieldNode(
        root,
        { enabled: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow('Gate evaluation failed');
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
      commit: 1,
    });
  });

  it('TEST-069 node active and 25C-06 use the compiled expression', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        target: { type: 'string', controls: { active: '../flag' } },
      },
    });
    writeFieldNode(
      root,
      { flag: true, target: 'shown' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.isActive).toBe(true);
    expect(root.__outputValue__).toEqual({ flag: true, target: 'shown' });
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target).toBeUndefined();
    expect(root.__outputValue__).toEqual({ flag: false });
  });

  it('CONTROLS-080 reads an opaque field written below a null object', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        user: { type: 'object' },
        probe: {
          type: 'string',
          default: 'D',
          controls: { active: '#/user/mode === "on"' },
        },
      },
    });
    writeFieldNode(
      root,
      { user: null },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { user: { mode: 'on' } },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.__childrenByName__?.user?.source).toEqual({ mode: 'on' });
    expect(root.__childrenByName__?.user?.extras).toEqual({ mode: 'on' });
    expect(root.__childrenByName__?.probe?.__value__).toBe('D');
    expect(root.__outputValue__).toEqual({ user: { mode: 'on' }, probe: 'D' });
  });

  it('CONTROLS-080 an if predicate reads the object created by a Merge', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        user: {
          type: 'object',
          if: {
            properties: { enabled: { const: true } },
            required: ['enabled'],
          },
          then: {
            properties: { guarded: { type: 'string' } },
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
    writeFieldNode(
      root,
      { user: { enabled: true } },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.__childrenByName__?.user?.source).toEqual({ enabled: true });
    expect(root.__childrenByName__?.user?.extras).toEqual({ enabled: true });
    expect(
      root.__childrenByName__?.user?.__childrenByName__?.guarded?.isActive,
    ).toBe(true);
  });

  it('28C-03 context slot supplies @ independently of host extras', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        user: {
          type: 'object',
          allOf: [
            {
              controls: { active: '@ && @.mode === "on"' },
              properties: { guarded: { type: 'string' } },
            },
          ],
        },
      },
    });
    root.runtime.context = { mode: 'on' };
    writeFieldNode(
      root,
      { user: null },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { user: { mode: 'off' } },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.__childrenByName__?.user?.source).toEqual({ mode: 'off' });
    expect(root.__childrenByName__?.user?.extras).toEqual({ mode: 'off' });
    expect(
      root.__childrenByName__?.user?.__childrenByName__?.guarded,
    ).toBeDefined();
  });

  it('CONTROLS-080 fills admitted children under a rejected root load', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        child: { type: 'string', default: 'D' },
        probe: {
          type: 'string',
          default: 'P',
          controls: { active: '#/child === "D"' },
        },
      },
    });
    loadFieldNodeAtMount(root, null);
    expect(root.source).toEqual({});
    expect(root.__outputValue__).toEqual({ child: 'D', probe: 'P' });
    expect(root.__childrenByName__?.child?.source).toBe('D');
    expect(root.__childrenByName__?.probe?.source).toBe('P');
  });

  it('TEST-069 fragment active evaluates a compiled host expression', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: { gated: { type: 'string' } },
        },
      ],
    });
    writeFieldNode(
      root,
      { flag: true, gated: 'on' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ flag: true, gated: 'on' });
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ flag: false });
  });

  it('SETTLE-045 recomputes a relocated gate after a later sibling is projected', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        p: {
          type: 'object',
          properties: {
            child: { type: 'string', controls: { active: '#/flag === 0' } },
          },
        },
        flag: { type: 'number' },
      },
    });
    writeFieldNode(
      root,
      { p: { child: 'yes' }, flag: 1 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.p?.__childrenByName__?.child,
    ).toBeUndefined();
    writeFieldNode(
      root.__childrenByName__!.flag,
      '0',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.p?.__childrenByName__?.child?.isActive,
    ).toBe(true);
    expect(root.__outputValue__).toEqual({ p: { child: 'yes' }, flag: 0 });
  });

  it('SETTLE-045 evaluates each shared reference at its bound host', () => {
    const { root } = createTestTree({
      type: 'object',
      $defs: {
        branch: {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            child: { type: 'string', controls: { active: '../flag' } },
          },
        },
      },
      properties: {
        p: { $ref: '#/$defs/branch' },
        q: { $ref: '#/$defs/branch' },
      },
    });
    writeFieldNode(
      root,
      {
        p: { flag: false, child: 'hidden' },
        q: { flag: true, child: 'shown' },
      },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({
      p: { flag: false },
      q: { flag: true, child: 'shown' },
    });
  });

  it('SETTLE-045 unescapes slash and tilde host segments for extras', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        'p/q~r': {
          type: 'object',
          allOf: [
            {
              controls: { active: './enabled' },
              properties: { child: { type: 'string' } },
            },
          ],
        },
      },
    });
    writeFieldNode(
      root,
      { 'p/q~r': { enabled: true, child: 'shown' } },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.['p/q~r']?.__childrenByName__?.child
        ?.__outputValue__,
    ).toBe('shown');
  });

  it('SETTLE-050 restarts the gate wheel from the same authored order', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: { value: { type: 'string' } },
        },
      ],
    });
    writeFieldNode(
      root,
      { flag: true, value: 'x' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const first = root.__outputValue__;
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
    expect(root.__outputValue__).toEqual(first);
  });

  it('SETTLE-050 opens mutually gated siblings whose written values satisfy each other', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { active: '../b' } },
        b: { type: 'boolean', controls: { active: '../a' } },
      },
    });
    writeFieldNode(
      root,
      { a: true, b: true },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.children?.map((child) => child.name)).toEqual(['a', 'b']);
    expect(root.__outputValue__).toEqual({ a: true, b: true });
  });

  it('SETTLE-050 refuses values that make two siblings close each other', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { active: '!../b' } },
        b: { type: 'boolean', controls: { active: '!../a' } },
      },
    });
    loadFieldNodeAtMount(root, {});
    expect(() =>
      writeFieldNode(
        root,
        { a: true, b: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow(/budget/);
    expect(root.children?.map((child) => child.name)).toEqual(['a', 'b']);
    expect(root.__outputValue__).toEqual({});
  });

  it('25C-06 combines discriminator tags and branch active expressions', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, enabled: { type: 'boolean' } },
      oneOf: [
        {
          controls: { active: './enabled' },
          properties: {
            kind: { type: 'string', const: 'x' },
            onlyX: { type: 'string' },
          },
        },
      ],
    });
    writeFieldNode(
      root,
      { kind: 'x', enabled: false, onlyX: 'value' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.onlyX).toBeUndefined();
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    // The value was an undeclared key while the branch did not apply; the field starts without it.
    expect(root.__childrenByName__?.onlyX).toBeDefined();
    expect(root.__childrenByName__?.onlyX?.__outputValue__).toBeUndefined();
  });

  it('SETTLE-017 invalidates a nested gate when an ancestor of its read path changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        p: {
          type: 'object',
          properties: {
            child: { type: 'string', controls: { active: '#/group/flag' } },
          },
        },
        group: { type: 'object', properties: { flag: { type: 'boolean' } } },
      },
    });
    writeFieldNode(
      root,
      { p: { child: 'visible' }, group: { flag: true } },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.p?.__childrenByName__?.child?.__outputValue__,
    ).toBe('visible');
    writeFieldNode(
      root.__childrenByName__!.group,
      { flag: false },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.p?.__childrenByName__?.child,
    ).toBeUndefined();
  });
});
