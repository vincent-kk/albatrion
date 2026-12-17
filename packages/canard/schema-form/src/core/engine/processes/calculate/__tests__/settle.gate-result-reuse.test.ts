import { describe, expect, it, vi } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeContext,
} from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

describe('pure gate projection baseline', () => {
  it('settles true and false conditions while retaining equal output references', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        kind: { type: 'string', default: 'a' },
      },
      anyOf: ['a', 'b'].map((kind) => ({
        controls: { active: `./kind === '${kind}'` },
        properties: { [kind]: { type: 'string', default: kind } },
      })),
    });
    loadFieldNodeAtMount(root, { kind: 'a' }, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ kind: 'a', a: 'a' });
    expect(root.__outputValue__).toBe(root.__outputValue__);
    writeFieldNode(
      root.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ kind: 'b', b: 'b' });
    const outputValue = root.__outputValue__;
    writeFieldNode(
      root.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toBe(outputValue);
  });

  it('reuses a successful context condition and retries each failed operation', () => {
    const callback = vi.fn(() => true);
    const { root } = createTestTree({
      type: 'object',
      properties: { kind: { type: 'string' } },
      anyOf: [
        {
          controls: { active: '@.gate()' },
          properties: { payload: { type: 'string', default: 'P' } },
        },
      ],
    });
    root.runtime.context = { gate: callback };
    loadFieldNodeAtMount(root, { kind: 'a' }, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ kind: 'a', payload: 'P' });
    expect(callback).toHaveBeenCalledTimes(1);
    const throwing = vi.fn(() => {
      throw new Error('gate');
    });
    expect(() => settleFieldNodeContext(root, { gate: throwing })).toThrow();
    expect(throwing).toHaveBeenCalledTimes(1);
    expect(() =>
      writeFieldNode(
        root,
        { kind: 'b' },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(throwing).toHaveBeenCalledTimes(2);
  });

  it('preserves another pure decision when an unrelated key changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
        toggle: { type: 'boolean' },
      },
      anyOf: [
        {
          controls: { active: "./kind === 'a'" },
          properties: { payload: { type: 'string', default: 'P' } },
        },
        {
          controls: { active: './toggle === true' },
          properties: { toggled: { type: 'string' } },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { kind: 'a', toggle: false },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.toggle,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({
      kind: 'a',
      toggle: true,
      payload: 'P',
    });
  });

  it('selects the exact array target again when its untemplated tail changes', () => {
    const guard = vi.fn((value: unknown) => {
      if (typeof value !== 'object' || value === null || !('p' in value))
        return false;
      const { p } = value;
      return isArray(p) && !(0 in p) && p[1] === 'on';
    });
    const { root } = createTestTree(
      {
        type: 'object',
        properties: {
          p: { type: 'array', prefixItems: [{ type: 'number' }], items: false },
          s: { type: 'string' },
        },
        if: { properties: { p: { type: 'array' } } },
        then: { properties: { p: { type: 'array', title: 'On' } } },
        else: { properties: { p: { type: 'array', title: 'Off' } } },
      },
      {
        compile: () => () => null,
        compileGuard: () => guard,
      },
    );
    loadFieldNodeAtMount(root, { p: [0, 'on'], s: 'a' }, WriteOption.Overwrite);
    const { p: array, s } = root.__childrenByName__ ?? {};
    if (!array || !s) throw new Error('Expected the tuple and sibling fields');
    expect(array.children).toHaveLength(1);
    expect(array.__schema__.schema).toMatchObject({ title: 'On' });
    expect(root.__outputValue__).toEqual({ p: [0, 'on'], s: 'a' });
    expect(guard).toHaveBeenCalled();
    guard.mockClear();
    writeFieldNode(
      array,
      [0, 'off'],
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(guard).toHaveBeenCalled();
    expect(array.__schema__.schema).toMatchObject({ title: 'Off' });
    expect(root.__outputValue__).toEqual({ p: [0, 'off'], s: 'a' });

    writeFieldNode(s, 'b', FieldNodeWriteKind.Input, WriteOption.Overwrite);
    expect(array.__schema__.schema).toMatchObject({ title: 'Off' });
    expect(root.__outputValue__).toEqual({ p: [0, 'off'], s: 'b' });

    writeFieldNode(
      array,
      [0, 'on'],
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ p: [0, 'on'], s: 'b' });
    expect(array.__schema__.schema).toMatchObject({ title: 'On' });
  });

  it('recovers the projected value after another gate throws', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
        toggle: { type: 'boolean' },
      },
      anyOf: [
        {
          controls: { active: "./kind === 'a'" },
          properties: { payload: { type: 'string', default: 'P' } },
        },
        {
          controls: { active: '@.gate() && ./toggle' },
          properties: { toggled: { type: 'string' } },
        },
      ],
    });
    root.runtime.context = { gate: () => true };
    loadFieldNodeAtMount(
      root,
      { kind: 'a', toggle: false },
      WriteOption.Overwrite,
    );
    expect(() =>
      settleFieldNodeContext(root, {
        gate: () => {
          throw new Error('failed settlement');
        },
      }),
    ).toThrow();
    expect(() =>
      writeFieldNode(
        root.__childrenByName__!.toggle,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    settleFieldNodeContext(root, { gate: () => true });
    writeFieldNode(
      root.__childrenByName__!.toggle,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({
      kind: 'a',
      toggle: false,
      payload: 'P',
    });
  });
});
