import { describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { WriteOption } from '../../../foundations/types/value';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import {
  dispatchBatch,
  dispatchInsert,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchRemove,
  dispatchWriteInput,
  subscribeFieldNode,
} from '../../dispatch';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { referenceNextExtras } from './fixtures/referenceNextExtras';

describe('single extras comparison observations', () => {
  it.each([false, true])(
    'keeps same-value object references and deliveries with declared child=%s',
    (declared) => {
      const { root } = createDispatchTree({
        type: 'object',
        properties: declared ? { known: { type: 'number' } } : {},
      });
      const input = {
        known: 1,
        extra: { value: 2 },
        nan: NaN,
        missing: undefined,
      };
      dispatchMount(root, input);
      dispatchWriteInput(root, structuredClone(input));
      const changed = vi.fn();
      root.runtime.onChange = changed;
      const delivered: number[] = [];
      subscribeFieldNode(root, ({ type }) => delivered.push(type));
      const value = root.__value__,
        outputValue = root.__outputValue__,
        extras = root.extras;
      const revisions = root.__revisionLedger__;
      for (const option of [WriteOption.Overwrite, WriteOption.Merge]) {
        dispatchWriteInput(root, structuredClone(input), option);
        expect(root.__value__).toBe(value);
        expect(root.__outputValue__).toBe(outputValue);
        expect(root.extras).toBe(extras);
        expect(root.__revisionLedger__).toEqual(revisions);
        expect(
          delivered.some((type) => type & FieldNodeEventType.UpdateValue),
        ).toBe(false);
        expect(changed).not.toHaveBeenCalled();
      }
    },
  );

  it('matches the original Merge copy for equal, changed, new-key and empty writes', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: { known: { type: 'number' } },
    });
    dispatchMount(root, { known: 1, first: { value: 2 }, last: 3 });
    dispatchWriteInput(root, { known: 1, first: { value: 2 }, last: 3 });
    const changed = vi.fn();
    root.runtime.onChange = changed;
    const delivered: number[] = [];
    subscribeFieldNode(root, ({ type }) => delivered.push(type));
    for (const input of [
      { first: { value: 2 } },
      { first: { value: 4 } },
      { added: 5 },
      {},
    ]) {
      const previous = root.extras;
      const output = root.__outputValue__;
      const revision = root.__revisionLedger__;
      const expected = referenceNextExtras(
        previous,
        input,
        new Set(['known']),
        true,
      );
      const equal = expected === previous;
      const before = structuredClone(input);
      delivered.length = 0;
      changed.mockClear();
      dispatchWriteInput(root, input, WriteOption.Merge);
      expect(input).toStrictEqual(before);
      expect(root.extras).toStrictEqual(expected);
      expect(Object.keys(Object(root.extras))).toEqual(
        Object.keys(Object(expected)),
      );
      expect(root.extras === previous).toBe(equal);
      expect(root.__outputValue__ === output).toBe(equal);
      expect(
        delivered.some((type) => type & FieldNodeEventType.UpdateValue),
      ).toBe(!equal);
      expect(changed).toHaveBeenCalledTimes(equal ? 0 : 1);
      if (equal) expect(root.__revisionLedger__).toEqual(revision);
    }
  });

  it.each([
    { type: 'array' },
    { type: 'array', prefixItems: [{ type: 'number' }] },
    { type: 'array', items: { type: 'number' } },
  ] satisfies BlueprintSchema[])(
    'keeps same-value array output, extras and revisions for %j',
    (schema) => {
      const { root } = createDispatchTree(schema);
      const input = [1, NaN, undefined];
      dispatchMount(root, input);
      dispatchWriteInput(root, [...input]);
      const value = root.__value__,
        outputValue = root.__outputValue__,
        extras = root.extras;
      const revisions = root.__revisionLedger__;
      const changed = vi.fn();
      root.runtime.onChange = changed;
      const delivered: number[] = [];
      subscribeFieldNode(root, ({ type }) => delivered.push(type));
      for (const option of [WriteOption.Overwrite, WriteOption.Merge]) {
        dispatchWriteInput(root, [...input], option);
        expect(root.__value__).toBe(value);
        expect(root.__outputValue__).toBe(outputValue);
        expect(root.extras).toBe(extras);
        expect(root.__revisionLedger__).toEqual(revisions);
        expect(
          delivered.some((type) => type & FieldNodeEventType.UpdateValue),
        ).toBe(false);
        expect(changed).not.toHaveBeenCalled();
      }
    },
  );

  it.each([
    { type: 'array' },
    { type: 'array', prefixItems: [{ type: 'number' }] },
  ] satisfies BlueprintSchema[])(
    'preserves unchanged children across extras-only writes for %j',
    (schema) => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, [1, 2]);
      const children = root.children,
        value = root.__value__,
        extras = root.extras;
      const revision =
        root.__revisionLedger__[FieldNodeEventType.UpdateChildren] ?? 0;
      const delivered: number[] = [];
      subscribeFieldNode(root, ({ type }) => delivered.push(type));
      dispatchPush(root, 3);
      expect(root.__value__).not.toBe(value);
      expect(root.children).toBe(children);
      expect(root.extras).not.toBe(extras);
      expect(root.__outputValue__).toEqual([1, 2, 3]);
      expect(
        root.__revisionLedger__[FieldNodeEventType.UpdateChildren] ?? 0,
      ).toBe(revision);
      expect(
        delivered.some((type) => type & FieldNodeEventType.UpdateValue),
      ).toBe(true);
      expect(dispatchPop(root)).toBe(3);
      const beforeBatch = root.__outputValue__;
      const changed = vi.fn();
      root.runtime.onChange = changed;
      dispatchBatch(root, () => {
        expect(dispatchRemove(root, 1)).toBe(2);
        expect(dispatchInsert(root, 1, 2)).toBe(2);
      });
      expect(root.__outputValue__).toEqual(beforeBatch);
      expect(changed).not.toHaveBeenCalled();
    },
  );

  it('keeps the key of an unselected fragment in the root output on a same-value Merge', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: { flag: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            h: { type: 'object', properties: { known: { type: 'number' } } },
          },
        },
      ],
    });
    dispatchMount(root, { flag: false, h: { known: 1, extra: { value: 2 } } });
    const extra = { value: 2 };
    dispatchWriteInput(root, { h: { extra } }, WriteOption.Merge);
    expect(readRetainedSlotSource(root, '/h', 'object')).toBeUndefined();
    expect(root.__outputValue__).toEqual({
      flag: false,
      h: { known: 1, extra: { value: 2 } },
    });
    dispatchWriteInput(root, { flag: true }, WriteOption.Merge);
    expect(root.__outputValue__).toEqual({ flag: true });
  });

  it('keeps the kept value of a hidden object on a same-value Merge', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        h: {
          type: 'object',
          controls: { active: '../flag' },
          properties: { known: { type: 'number' } },
        },
      },
    });
    const h = { known: 1, extra: { value: 2 } };
    dispatchMount(root, { flag: false, h });
    expect(readRetainedSlotSource(root, '/h')).toEqual(h);
    dispatchWriteInput(root, { h: { extra: { value: 2 } } }, WriteOption.Merge);
    expect(readRetainedSlotSource(root, '/h')).toEqual(h);
    dispatchWriteInput(root, { flag: true }, WriteOption.Merge);
    expect(root.__outputValue__).toEqual({ flag: true, h });
  });
});
