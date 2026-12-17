import { describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import {
  FieldNodeState,
  ValidationMode,
} from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { dispatchBatch } from '../utils/entry/dispatchBatch';
import { dispatchFinishInput } from '../utils/entry/dispatchFinishInput';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchSetExternalErrors } from '../utils/entry/dispatchSetExternalErrors';
import { dispatchSetState } from '../utils/entry/dispatchSetState';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { dispatchWriteInput } from '../utils/entry/dispatchWriteInput';
import { readFieldNodeRevision } from '../utils/read/readFieldNodeRevision';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { getDispatchChild } from './fixtures/getDispatchChild';

/** Revision channel consumed by the input binding. */
const REFRESH = FieldNodeEventType.RequestRefresh;

describe('binding input entries', () => {
  it('REACT-009 later partial ancestor writes preserve untouched input provenance', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        input: { type: 'string' },
        other: { type: 'string' },
      },
    });
    dispatchMount(root, { input: 'old', other: 'old' });
    const input = getDispatchChild(root, 'input');
    const other = getDispatchChild(root, 'other');
    const inputRevision = readFieldNodeRevision(input, REFRESH);
    const otherRevision = readFieldNodeRevision(other, REFRESH);
    const listener = vi.fn();
    subscribeFieldNode(input, listener);
    dispatchBatch(root, () => {
      dispatchWriteInput(input, 'typed');
      dispatchSetValue(root, { other: 'external' }, WriteOption.Merge);
    });
    expect(input.__value__).toBe('typed');
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Input });
    expect(readFieldNodeRevision(input, REFRESH)).toBe(inputRevision);
    expect(readFieldNodeRevision(other, REFRESH)).toBe(otherRevision + 1);
  });

  it('REACT-009 mixed batch keeps each final write source and only excludes input targets', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        input: { type: 'string' },
        caller: { type: 'string' },
      },
    });
    dispatchMount(root, { input: 'old', caller: 'old' });
    const input = getDispatchChild(root, 'input');
    const caller = getDispatchChild(root, 'caller');
    const inputRevision = readFieldNodeRevision(input, REFRESH);
    const callerRevision = readFieldNodeRevision(caller, REFRESH);
    const listener = vi.fn();
    subscribeFieldNode(input, listener);
    dispatchBatch(root, () => {
      dispatchWriteInput(input, 'typed');
      dispatchSetValue(caller, 'external');
    });
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Input });
    expect(readFieldNodeRevision(input, REFRESH)).toBe(inputRevision);
    expect(readFieldNodeRevision(caller, REFRESH)).toBe(callerRevision + 1);
    dispatchBatch(root, () => {
      dispatchWriteInput(input, 'typed again');
      dispatchSetValue(input, 'replaced');
    });
    expect(
      listener.mock.lastCall![0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.CallerReplace });
    expect(readFieldNodeRevision(input, REFRESH)).toBe(inputRevision + 1);
  });

  it('WRITE-083 finish in a batch trims the pending input and preserves automatic source', () => {
    const { root } = createDispatchTree({
      type: 'string',
      options: { trim: true },
    });
    dispatchMount(root, ' old ');
    const revision = readFieldNodeRevision(root, REFRESH);
    const listener = vi.fn();
    subscribeFieldNode(root, listener);
    dispatchBatch(root, () => {
      dispatchWriteInput(root, ' new ');
      dispatchFinishInput(root);
    });
    expect(root.__value__).toBe('new');
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Automatic });
    expect(readFieldNodeRevision(root, REFRESH)).toBe(revision + 1);
  });

  it('REACT-010 marked input groups value, external-error clearing and edited in one commit', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    dispatchSetExternalErrors(root, [{ dataPath: '', message: 'external' }]);
    const before = runtime.commitNumber;
    dispatchWriteInput(root, 'new');
    expect(root.__value__).toBe('new');
    expect(runtime.nodeErrors?.has(root)).toBe(false);
    expect(root.__state__[FieldNodeState.Edited]).toBe(true);
    expect(runtime.commitNumber).toBe((before ?? 0) + 1);
  });

  it('REACT-009 input source excludes its target but refreshes derived peers', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        input: { type: 'string' },
        copy: { type: 'string', controls: { derived: '../input' } },
        kept: { type: 'string' },
      },
    });
    dispatchMount(root, { input: 'old', kept: 'same' });
    const input = getDispatchChild(root, 'input');
    const copy = getDispatchChild(root, 'copy');
    const kept = getDispatchChild(root, 'kept');
    const listener = vi.fn();
    subscribeFieldNode(input, listener);
    const inputRevision = readFieldNodeRevision(input, REFRESH);
    const copyRevision = readFieldNodeRevision(copy, REFRESH);
    const keptRevision = readFieldNodeRevision(kept, REFRESH);
    dispatchWriteInput(input, 'new');
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Input });
    expect(readFieldNodeRevision(input, REFRESH)).toBe(inputRevision);
    expect(readFieldNodeRevision(copy, REFRESH)).toBe(copyRevision + 1);
    expect(readFieldNodeRevision(kept, REFRESH)).toBe(keptRevision);
  });

  it('REACT-009 batch preserves input source and Refresh exclusion', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchMount(root, 'old');
    const revision = readFieldNodeRevision(root, REFRESH);
    const listener = vi.fn();
    subscribeFieldNode(root, listener);
    dispatchBatch(root, () => dispatchWriteInput(root, 'new'));
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Input });
    expect(readFieldNodeRevision(root, REFRESH)).toBe(revision);
  });

  it('WRITE-083 finish trims automatically without clearing errors or edited and refreshes input', () => {
    const { root, runtime } = createDispatchTree({
      type: 'string',
      options: { trim: true },
    });
    dispatchMount(root, '  value  ');
    const errors = [{ dataPath: '', message: 'external' }];
    dispatchSetExternalErrors(root, errors);
    dispatchSetState(root, { [FieldNodeState.Edited]: true });
    const state = root.__state__;
    const listener = vi.fn();
    subscribeFieldNode(root, listener);
    const refresh = readFieldNodeRevision(
      root,
      FieldNodeEventType.RequestRefresh,
    );
    dispatchFinishInput(root);
    expect(root.__value__).toBe('value');
    expect(runtime.nodeErrors?.get(root)).toBe(errors);
    expect(root.__state__).toBe(state);
    expect(readFieldNodeRevision(root, FieldNodeEventType.RequestRefresh)).toBe(
      refresh + 1,
    );
    expect(
      listener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Automatic });
  });

  it('WRITE-083 unchanged finish makes no commit or delivery', () => {
    const { root, runtime } = createDispatchTree({
      type: 'string',
      options: { trim: true },
    });
    dispatchMount(root, 'value');
    const commit = runtime.commitNumber;
    const listener = vi.fn();
    subscribeFieldNode(root, listener);
    dispatchFinishInput(root);
    expect(runtime.commitNumber).toBe(commit);
    expect(listener).not.toHaveBeenCalled();
  });

  it('WRITE-083 form and call suppression prevent trim before the behavior runs', () => {
    const { root, runtime } = createDispatchTree({
      type: 'string',
      options: { trim: true },
    });
    dispatchMount(root, ' value ');
    runtime.disableAutomaticWrites = true;
    const commit = runtime.commitNumber;
    dispatchFinishInput(root);
    expect(root.__value__).toBe(' value ');
    runtime.disableAutomaticWrites = false;
    dispatchFinishInput(root, WriteOption.DisableAutomaticWrites);
    expect(root.__value__).toBe(' value ');
    expect(runtime.commitNumber).toBe(commit);
  });

  it('69C-05 deferred mount omits validation while default mount requests it once', () => {
    const validate = vi.fn(() => null);
    const validator = {
      compile: () => validate,
      compileGuard: () => () => true,
    };
    const deferred = createDispatchTree(
      { type: 'string' },
      undefined,
      validator,
    );
    deferred.runtime.validationMode = ValidationMode.OnChange;
    dispatchMount(deferred.root, 'first', undefined, {
      deferValidation: true,
    });
    expect(deferred.runtime.validationPendingTargets).toBeUndefined();
    const immediate = createDispatchTree(
      { type: 'string' },
      undefined,
      validator,
    );
    immediate.runtime.validationMode = ValidationMode.OnChange;
    const stampBefore = immediate.runtime.validationStamp ?? 0;
    dispatchMount(immediate.root, 'second');
    expect(immediate.runtime.validationLoadStamp).toBe(stampBefore + 1);
    expect(
      immediate.runtime.validationStamp! -
        immediate.runtime.validationLoadStamp!,
    ).toBe(1);
    expect(
      immediate.runtime.validationPendingTargets?.has(immediate.root),
    ).toBe(true);
  });
});

describe('binding input of a virtual node (R2)', () => {
  it('rejects an invalid virtual shape at the value mark and leaves external errors, state and value untouched', () => {
    const { root, runtime } = createDispatchTree({
      type: 'object',
      properties: {
        startDate: { type: 'string' },
        endDate: { type: 'string' },
      },
      options: { virtual: { period: { fields: ['startDate', 'endDate'] } } },
    });
    dispatchMount(root, { startDate: 's0', endDate: 'e0' });
    const period = getDispatchChild(root, 'period');
    const issue = { dataPath: '/period', message: 'server' };
    dispatchSetExternalErrors(period, [issue]);
    expect(() => dispatchWriteInput(period, 'bad')).toThrow(
      'Invalid virtual node values at /period',
    );
    expect(runtime.nodeErrors?.get(period)).toEqual([issue]);
    expect(period.__state__).toEqual({});
    expect(root.__outputValue__).toEqual({ startDate: 's0', endDate: 'e0' });
  });
});
