import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeContext,
} from '../entries';
import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';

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

  it('keeps user callbacks and repeated throws on the full evaluation path', () => {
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
    expect(callback.mock.calls.length).toBeGreaterThan(1);
    const throwing = vi.fn(() => {
      throw new Error('gate');
    });
    expect(() => settleFieldNodeContext(root, { gate: throwing })).toThrow();
    const contextCalls = throwing.mock.calls.length;
    expect(contextCalls).toBeGreaterThan(0);
    expect(() =>
      writeFieldNode(
        root,
        { kind: 'b' },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(throwing.mock.calls.length).toBeGreaterThan(contextCalls);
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
