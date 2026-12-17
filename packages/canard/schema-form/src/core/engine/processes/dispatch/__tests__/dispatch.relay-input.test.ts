import { describe, expect, it, vi } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import { settleFieldNodeItems as arrangeFieldNodeItems } from '@/schema-form/core/engine/processes/calculate';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { adoptFieldNodeChain } from '../utils/chain/adoptFieldNodeChain';
import { dispatchBatch } from '../utils/entry/dispatchBatch';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchRelayInput } from '../utils/entry/dispatchRelayInput';
import { dispatchSetExternalErrors } from '../utils/entry/dispatchSetExternalErrors';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { readFieldNodeRevision } from '../utils/read/readFieldNodeRevision';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { getDispatchChild } from './fixtures/getDispatchChild';

/** Default replacement flags for each relayed input. */
const OPTION = WriteOption.Overwrite;
/** Revision channel that controls input replacement. */
const REFRESH = FieldNodeEventType.RequestRefresh;

// filid:contract input-relay-lifetime
describe('binding input relay', () => {
  it('does not Refresh the relayed node when the parent commits its emitted value', () => {
    const { root, runtime } = createDispatchTree({
      type: 'object',
      properties: { input: { type: 'string' }, other: { type: 'string' } },
    });
    dispatchMount(root, { input: 'old', other: 'old' });
    const input = getDispatchChild(root, 'input');
    const other = getDispatchChild(root, 'other');
    const before = readFieldNodeRevision(input, REFRESH);
    const siblingBefore = readFieldNodeRevision(other, REFRESH);
    dispatchRelayInput(input, 'x', OPTION, (value) =>
      dispatchSetValue(root, { input: value, other: 'computed' }),
    );
    expect(input.__value__).toBe('x');
    expect(readFieldNodeRevision(input, REFRESH)).toBe(before);
    expect(readFieldNodeRevision(other, REFRESH)).toBe(siblingBefore + 1);
    expect(runtime.inputEmissions).toBeUndefined();
  });

  it('does not Refresh a terminal array input when the parent commits an equal copy of its emitted value', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        choices: {
          type: 'array',
          options: { terminal: true },
          items: { type: 'string' },
        },
      },
    });
    dispatchMount(root, {});
    const choices = getDispatchChild(root, 'choices');
    const before = readFieldNodeRevision(choices, REFRESH);
    const emitted = ['red'];
    dispatchRelayInput(choices, emitted, OPTION, (value) =>
      dispatchSetValue(root, { choices: value }),
    );
    expect(choices.__value__).toEqual(emitted);
    expect(readFieldNodeRevision(choices, REFRESH)).toBe(before);
  });

  it('Refreshes a terminal array input when the parent mutates its emitted value before writing it', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        choices: {
          type: 'array',
          options: { terminal: true },
          items: { type: 'string' },
        },
      },
    });
    dispatchMount(root, {});
    const choices = getDispatchChild(root, 'choices');
    const before = readFieldNodeRevision(choices, REFRESH);
    dispatchRelayInput(choices, ['red'], OPTION, (value) => {
      if (isArray(value)) value[0] = 'blue';
      dispatchSetValue(root, { choices: value });
    });
    expect(choices.__value__).toEqual(['blue']);
    expect(readFieldNodeRevision(choices, REFRESH)).toBe(before + 1);
  });

  it('Refreshes the relayed node when the parent commits a different value', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const before = readFieldNodeRevision(root, REFRESH);
    dispatchRelayInput(root, 'x', OPTION, () => dispatchSetValue(root, 'X'));
    expect(root.__value__).toBe('X');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before + 1);
  });

  it('keeps only the last emission: emitting x then y and committing x refreshes it', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const before = readFieldNodeRevision(root, REFRESH);
    dispatchBatch(root, () => {
      dispatchRelayInput(root, 'x', OPTION, () => dispatchSetValue(root, 'x'));
      dispatchRelayInput(root, 'y', OPTION, () => dispatchSetValue(root, 'Y'));
      expect(runtime.inputEmissions).toHaveLength(1);
      expect(runtime.inputEmissions?.[0]?.node).toBe(root);
      expect(runtime.inputEmissions?.[0]?.value).toBe('y');
      dispatchSetValue(root, 'x');
    });
    expect(root.__value__).toBe('x');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before + 1);
  });

  it('evaluates an updater once at entry and passes its value to the callback', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const updater = vi.fn((value: string) => value + 'x');
    const relay = vi.fn((value: unknown) => dispatchSetValue(root, value));
    dispatchRelayInput(root, updater, OPTION, relay);
    expect(updater).toHaveBeenCalledExactlyOnceWith('old');
    expect(relay).toHaveBeenCalledExactlyOnceWith('oldx', OPTION);
    expect(root.__value__).toBe('oldx');
  });

  it('evaluates an updater against earlier pending writes inside a user batch', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const updater = vi.fn((value: string) => value + 'x');
    dispatchBatch(root, () => {
      dispatchSetValue(root, 'pending');
      dispatchRelayInput(root, updater, OPTION, (value) =>
        dispatchSetValue(root, value),
      );
    });
    expect(updater).toHaveBeenCalledExactlyOnceWith('pending');
    expect(root.__value__).toBe('pendingx');
  });

  it('consumes relay records before a commit listener starts a reentrant write', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    let first = true;
    const before = readFieldNodeRevision(root, REFRESH);
    subscribeFieldNode(root, () => {
      if (!first) return;
      first = false;
      expect(runtime.inputEmissions).toBeUndefined();
      dispatchSetValue(root, 'followup');
    });
    dispatchRelayInput(root, 'x', OPTION, (value) =>
      dispatchSetValue(root, value),
    );
    expect(first).toBe(false);
    expect(root.__value__).toBe('followup');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before + 1);
  });

  it('keeps the screen across an untouched relay and a matching independent write', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const before = readFieldNodeRevision(root, REFRESH);
    dispatchRelayInput(root, 'x', OPTION, () => undefined);
    expect(runtime.inputEmissions).toBeUndefined();
    expect(root.__value__).toBe('old');
    dispatchSetValue(root, 'x');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before);
  });

  it('retains a nested relay until the outer user batch commits and then clears it', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const before = readFieldNodeRevision(root, REFRESH);
    dispatchBatch(root, () => {
      dispatchRelayInput(root, 'x', OPTION, (value) =>
        dispatchSetValue(root, value),
      );
      expect(runtime.inputEmissions).toHaveLength(1);
      expect(root.__value__).toBe('x');
    });
    expect(root.__value__).toBe('x');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before);
    expect(runtime.inputEmissions).toBeUndefined();
    dispatchSetValue(root, 'later');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before + 1);
  });

  it('keeps a nested relay through the empty batch and its later matching write', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const before = readFieldNodeRevision(root, REFRESH);
    dispatchBatch(root, () => {
      dispatchRelayInput(root, 'x', OPTION, () => undefined);
      expect(runtime.inputEmissions).toHaveLength(1);
      expect(readFieldNodeRevision(root, REFRESH)).toBe(before);
    });
    expect(runtime.inputEmissions).toBeUndefined();
    expect(root.__value__).toBe('old');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before);
    dispatchSetValue(root, 'x');
    expect(readFieldNodeRevision(root, REFRESH)).toBe(before);
  });

  it('keeps a moved input mounted when its final source matches its emission', () => {
    const { root, runtime } = createDispatchTree({
      type: 'array',
      items: { type: 'string' },
    });
    dispatchMount(root, ['old']);
    const input = getDispatchChild(root, '0');
    const before = readFieldNodeRevision(input, REFRESH);
    dispatchBatch(root, () => {
      dispatchRelayInput(input, 'x', OPTION, (value) => {
        arrangeFieldNodeItems(root, {
          kind: 'insert',
          index: 0,
          value: 'inserted',
        });
        expect(input.path).toBe('/1');
        dispatchSetValue(input, value);
      });
    });
    expect(root.__value__).toEqual(['inserted', 'x']);
    expect(readFieldNodeRevision(input, REFRESH)).toBe(before);
    expect(runtime.inputEmissions).toBeUndefined();
  });

  it('leaves no relay in either runtime when the callback replaces the root', () => {
    const previous = createDispatchTree({ type: 'string' });
    dispatchMount(previous.root, 'old');
    dispatchSetExternalErrors(previous.root, [
      { dataPath: '', message: 'kept' },
    ]);
    const state = previous.root.__state__;
    const next = createDispatchTree({ type: 'string' });
    expect(() =>
      dispatchRelayInput(previous.root, 'x', OPTION, () => {
        adoptFieldNodeChain(previous.root, next.root);
        expect(next.runtime.inputEmissions).toBeUndefined();
        dispatchMount(next.root, 'x');
      }),
    ).not.toThrow();
    expect(previous.runtime.inputEmissions).toBeUndefined();
    expect(next.runtime.inputEmissions).toBeUndefined();
    expect(previous.root.__state__).toBe(state);
    expect(previous.runtime.nodeErrors?.get(previous.root)).toEqual([
      { dataPath: '', message: 'kept' },
    ]);
    expect(next.root.__value__).toBe('x');
  });

  it.each([
    { type: 'object', value: { x: 'new' }, copy: { x: 'new' } },
    { type: 'array', value: ['new'], copy: ['new'] },
  ])(
    'asks no refresh when the stored source equals its own relayed $type by content',
    ({ type, value, copy }) => {
      const { root } = createDispatchTree({
        type,
        options: { terminal: true },
      });
      dispatchMount(root);
      const before = readFieldNodeRevision(root, REFRESH);
      dispatchRelayInput(root, value, OPTION, () =>
        dispatchSetValue(root, copy),
      );
      expect(root.__value__).toEqual(value);
      expect(root.__value__).not.toBe(value);
      expect(readFieldNodeRevision(root, REFRESH)).toBe(before);
    },
  );
});
