import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import { updateFieldNodeGlobalErrors } from '@/schema-form/core/engine/processes/validate';

import { adoptFieldNodeChain } from '../utils/chain/adoptFieldNodeChain';
import { dispatchBatch } from '../utils/entry/dispatchBatch';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchSetExternalErrors } from '../utils/entry/dispatchSetExternalErrors';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { createUnreadableIssues } from './fixtures/createUnreadableIssues';
import { getDispatchChild } from './fixtures/getDispatchChild';

// filid:contract EVENT-030
it('closes a replacement when retained external errors throw during adoption', () => {
  const previous = createDispatchTree({ type: 'string' });
  const next = createDispatchTree({ type: 'string' });
  dispatchMount(previous.root, 'old');
  const report = vi.fn();
  previous.runtime.errorReporter = { hasConsumer: () => true, report };
  let continued = false;
  let broken = false;
  const failure = new Error('adoption external array');
  const errors = new Proxy([], {
    get(target, property, receiver) {
      if (broken && property === 'length') throw failure;
      return Reflect.get(target, property, receiver);
    },
  });
  dispatchSetExternalErrors(previous.root, errors);
  expect(() =>
    dispatchBatch(previous.root, () => {
      broken = true;
      adoptFieldNodeChain(previous.root, next.root);
      continued = true;
    }),
  ).toThrow(failure);
  expect(continued).toBe(true);
  expect(report).toHaveBeenCalledTimes(1);
  expect(report.mock.calls[0][0].error).toBe(failure);
  expect(previous.runtime.entryDepth).toBe(0);
  expect(next.runtime.entryDepth).toBe(0);
  broken = false;
  const onChange = vi.fn();
  next.runtime.onChange = onChange;
  dispatchSetValue(next.root, 'recovered');
  expect(onChange).toHaveBeenCalledExactlyOnceWith('recovered');
});

it('finishes the owner link when the injected reporter throws during adoption', () => {
  const previous = createDispatchTree({ type: 'string' });
  const next = createDispatchTree({ type: 'string' });
  dispatchMount(previous.root, 'old');
  const failure = new Error('adoption consumer');
  next.runtime.errorReporter = {
    hasConsumer: () => {
      throw failure;
    },
    report: () => undefined,
  };
  expect(() =>
    dispatchBatch(previous.root, () => {
      adoptFieldNodeChain(previous.root, next.root);
    }),
  ).toThrow(failure);
  expect(previous.runtime.entryDepth).toBe(0);
  expect(next.runtime.entryDepth).toBe(0);
  expect(previous.runtime.adoptedRoot).toBe(next.root);
  expect(previous.root.isDisposed).toBe(true);
  next.runtime.errorReporter = undefined;
  const event = vi.fn();
  const onChange = vi.fn();
  subscribeFieldNode(next.root, event);
  next.runtime.onChange = onChange;
  dispatchSetValue(next.root, 'recovered');
  expect(event).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('recovered');
  const later = new Error('later');
  expect(() =>
    dispatchSetValue(next.root, () => {
      throw later;
    }),
  ).toThrow(later);
});

it('drops a failed root restore before mount and reports its failure only once', () => {
  const previous = createDispatchTree({ type: 'string' });
  const next = createDispatchTree({ type: 'string' });
  next.runtime.validationMode = ValidationMode.None;
  dispatchMount(previous.root, 'old');
  const failure = new Error('retained root list');
  let broken = false;
  const errors = new Proxy([], {
    get(target, key, receiver) {
      if (broken && key === 'length') throw failure;
      return Reflect.get(target, key, receiver);
    },
  });
  dispatchSetExternalErrors(previous.root, errors);
  const report = vi.fn();
  previous.runtime.errorReporter = { hasConsumer: () => true, report };
  expect(() =>
    dispatchBatch(previous.root, () => {
      broken = true;
      adoptFieldNodeChain(previous.root, next.root);
      dispatchMount(next.root, 'mounted');
    }),
  ).toThrow(failure);
  expect(report.mock.calls.map(([record]) => record.error)).toEqual([failure]);
  expect(() => updateFieldNodeGlobalErrors(next.root)).not.toThrow();
  // The bad list stays unreadable: a later global-error rebuild must not revisit it.
  expect(() => dispatchMount(next.root, 'again')).not.toThrow();
  const event = vi.fn();
  const onChange = vi.fn();
  subscribeFieldNode(next.root, event);
  next.runtime.onChange = onChange;
  dispatchSetValue(next.root, 'recovered');
  expect(event).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('recovered');
});

it('completes adoption and mount after previous-root external aggregation fails', () => {
  const schema = { type: 'object', properties: { a: { type: 'string' } } };
  const previous = createDispatchTree(schema);
  const next = createDispatchTree(schema);
  next.runtime.validationMode = ValidationMode.None;
  dispatchMount(previous.root, { a: 'old' });
  const failure = new Error('previous aggregate');
  const { issues, breakList } = createUnreadableIssues(() => {
    throw failure;
  });
  dispatchSetExternalErrors(previous.root, issues);
  breakList();
  const report = vi.fn();
  previous.runtime.errorReporter = { hasConsumer: () => true, report };
  let mounted = false;
  expect(() =>
    dispatchBatch(previous.root, () => {
      dispatchSetExternalErrors(getDispatchChild(previous.root, 'a'), [
        { dataPath: '/a', message: 'child' },
      ]);
      adoptFieldNodeChain(previous.root, next.root);
      dispatchMount(next.root, { a: 'new' });
      mounted = true;
    }),
  ).toThrow(failure);
  expect(mounted).toBe(true);
  expect(previous.root.isDisposed).toBe(true);
  expect(report.mock.calls.map(([record]) => record.error)).toEqual([failure]);
  const event = vi.fn();
  const onChange = vi.fn();
  subscribeFieldNode(next.root, event);
  next.runtime.onChange = onChange;
  dispatchSetValue(getDispatchChild(next.root, 'a'), 'recovered');
  expect(event).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ a: 'recovered' });
});

it('settles the adopted owner when aggregation capture itself loses its reporter', () => {
  const schema = { type: 'object', properties: { a: { type: 'string' } } };
  const previous = createDispatchTree(schema);
  const next = createDispatchTree(schema);
  next.runtime.validationMode = ValidationMode.None;
  dispatchMount(previous.root, { a: 'old' });
  let armed = false;
  const failure = new Error('aggregate reporter');
  const { issues, breakList } = createUnreadableIssues(() => {
    armed = true;
    throw new Error('aggregate');
  });
  dispatchSetExternalErrors(previous.root, issues);
  breakList();
  const report = vi.fn();
  previous.runtime.errorReporter = {
    hasConsumer() {
      if (armed) throw failure;
      return true;
    },
    report,
  };
  expect(() =>
    dispatchBatch(previous.root, () => {
      dispatchSetExternalErrors(getDispatchChild(previous.root, 'a'), [
        { dataPath: '/a', message: 'child' },
      ]);
      adoptFieldNodeChain(previous.root, next.root);
    }),
  ).toThrow(failure);
  expect(previous.root.isDisposed).toBe(true);
  expect(report).not.toHaveBeenCalled();
  armed = false;
  const event = vi.fn();
  const onChange = vi.fn();
  subscribeFieldNode(next.root, event);
  next.runtime.onChange = onChange;
  dispatchSetValue(next.root, { a: 'recovered' });
  expect(event).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ a: 'recovered' });
});
