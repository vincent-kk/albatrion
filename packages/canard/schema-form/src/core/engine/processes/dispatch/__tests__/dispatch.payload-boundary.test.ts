import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import type { FieldNodeDelivery } from '@/schema-form/core/engine/structures/record';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { runDeliveryWaves } from '../utils/chain/runDeliveryWaves';
import { dispatchRemove } from '../utils/entry/dispatchRemove';
import { dispatchSetState } from '../utils/entry/dispatchSetState';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { readFieldNodeRevision } from '../utils/read/readFieldNodeRevision';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { getDispatchChild } from './fixtures/getDispatchChild';

/** Commit without draining, reproducing multiple commits inside one delivery boundary. */
const commit = (node: DispatchTestNode, value: unknown) =>
  writeFieldNode(
    node,
    value,
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );

/** Observe the public value payload without depending on pending envelope layout. */
const value = (event: FieldNodeDelivery) => event.payload?.[FieldNodeEventType.UpdateValue];

// Regression characterization: the same assertions run against the archived baseline.
describe('payload boundary differential characterization', () => {
  it('01 preserves baselines before and after subscription, including an unobserved wave', () => {
    const { root } = createDispatchTree({ type: 'string' });
    commit(root, 'A');
    commit(root, 'B');
    const seen: unknown[] = [];
    const unsubscribe = subscribeFieldNode(root, (event) =>
      seen.push(value(event)),
    );
    runDeliveryWaves(root);
    expect(seen).toEqual([{ previous: undefined, current: 'B' }]);
    unsubscribe();
    dispatchSetValue(root, 'C');
    subscribeFieldNode(root, (event) => seen.push(value(event)));
    expect(seen).toHaveLength(1);
    dispatchSetValue(root, 'D');
    expect(seen[1]).toEqual({ previous: 'C', current: 'D' });

    const late = createDispatchTree({ type: 'string' }).root;
    dispatchSetValue(late, 'A');
    commit(late, 'B');
    const lateEvents: FieldNodeDelivery[] = [];
    const remove = subscribeFieldNode(late, (event) => lateEvents.push(event));
    expect(lateEvents).toHaveLength(0);
    runDeliveryWaves(late);
    expect(value(lateEvents[0])).toEqual({ previous: 'A', current: 'B' });
    commit(late, 'C');
    remove();
    runDeliveryWaves(late);
    subscribeFieldNode(late, (event) => lateEvents.push(event));
    dispatchSetValue(late, 'D');
    expect(value(lateEvents[1])).toEqual({ previous: 'C', current: 'D' });
  });

  it('02 merges two committed values into one wave without merging revisions', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchSetValue(root, 'A');
    const revision = readFieldNodeRevision(root, FieldNodeEventType.UpdateValue);
    const number = runtime.commitNumber ?? 0;
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    commit(root, 'B');
    commit(root, 'C');
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdateValue)).toBe(revision + 2);
    expect(runtime.commitNumber).toBe(number + 2);
    expect(events).toHaveLength(0);
    runDeliveryWaves(root);
    expect(events).toHaveLength(1);
    expect(value(events[0])).toEqual({ previous: 'A', current: 'C' });
    expect(events[0].options?.[FieldNodeEventType.UpdateValue]).toEqual({
      source: FieldNodeWriteKind.CallerReplace,
    });
  });

  it('03 keeps A to B to A across commits as an announced event', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchSetValue(root, 'A');
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    commit(root, 'B');
    commit(root, 'A');
    runDeliveryWaves(root);
    expect(events).toHaveLength(1);
    expect(events[0].type & FieldNodeEventType.UpdateValue).toBe(FieldNodeEventType.UpdateValue);
    expect(value(events[0])).toEqual({ previous: 'A', current: 'A' });
  });

  it('04 fixes the whole wave before synchronous feedback and unsubscribe/resubscribe', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    dispatchSetValue(root, { a: 'A', b: 'A' });
    const a = getDispatchChild(root, 'a'),
      b = getDispatchChild(root, 'b');
    const seen: unknown[] = [];
    let remove = () => {};
    subscribeFieldNode(a, () => {
      remove();
      subscribeFieldNode(b, (event) => seen.push(['late', value(event)]));
      dispatchSetValue(b, 'C');
    });
    subscribeFieldNode(b, (event) => seen.push(['kept', value(event)]));
    remove = subscribeFieldNode(b, () => seen.push('removed'));
    dispatchSetValue(root, { a: 'B', b: 'B' });
    expect(seen).toEqual([
      ['kept', { previous: 'A', current: 'B' }],
      ['kept', { previous: 'B', current: 'C' }],
      ['late', { previous: 'B', current: 'C' }],
    ]);
  });

  it('05 advances only committed bits independently of subscriptions', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchSetValue(root, 'A');
    const valueRevision = readFieldNodeRevision(root, FieldNodeEventType.UpdateValue);
    const stateRevision = readFieldNodeRevision(root, FieldNodeEventType.UpdateState);
    const pathRevision = readFieldNodeRevision(root, FieldNodeEventType.UpdatePath);
    const ledger = root.__revisionLedger__;
    dispatchSetValue(root, 'B');
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdateValue)).toBe(valueRevision + 1);
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdateState)).toBe(stateRevision);
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdatePath)).toBe(pathRevision);
    for (let bit = 1; bit <= FieldNodeEventType.UpdateDiagnostics; bit <<= 1)
      expect(root.__revisionLedger__[bit] ?? 0, FieldNodeEventType[bit]).toBe(
        (ledger[bit] ?? 0) +
          (bit === FieldNodeEventType.UpdateValue || bit === FieldNodeEventType.RequestRefresh ? 1 : 0),
      );
    const subscribedLedger = root.__revisionLedger__;
    subscribeFieldNode(root, () => {});
    dispatchSetValue(root, 'C');
    for (let bit = 1; bit <= FieldNodeEventType.UpdateDiagnostics; bit <<= 1)
      expect(root.__revisionLedger__[bit] ?? 0, FieldNodeEventType[bit]).toBe(
        (subscribedLedger[bit] ?? 0) +
          (bit === FieldNodeEventType.UpdateValue || bit === FieldNodeEventType.RequestRefresh ? 1 : 0),
      );

    const array = createDispatchTree({
      type: 'array',
      items: { type: 'string' },
    }).root;
    dispatchSetValue(array, ['a', 'b']);
    const item = array.children![1];
    const pathEvents: FieldNodeDelivery[] = [];
    subscribeFieldNode(item, (event) => pathEvents.push(event));
    dispatchRemove(array, 0);
    expect(pathEvents[0].payload?.[FieldNodeEventType.UpdatePath]).toEqual({
      previous: '/1',
      current: '/0',
    });
    expect(Object.isFrozen(pathEvents[0].payload?.[FieldNodeEventType.UpdatePath])).toBe(true);
  });

  it('06 preserves previous/current value references and shares one event among listeners', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: { a: { type: 'string' } },
    });
    dispatchSetValue(root, { a: 'A' });
    const before = root.__value__,
      beforeOutputValue = root.__outputValue__;
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    subscribeFieldNode(root, (event) => events.push(event));
    dispatchSetValue(root, { a: 'B' });
    expect(events[0]).toBe(events[1]);
    const payload = value(events[0]);
    expect(payload).toEqual({
      previous: { value: before, outputValue: beforeOutputValue },
      current: { value: root.__value__, outputValue: root.__outputValue__ },
    });
    expect((payload as { previous: { value: unknown } }).previous.value).toBe(
      before,
    );
    expect((payload as { current: { value: unknown } }).current.value).toBe(
      root.__value__,
    );
    expect(
      (payload as { previous: { outputValue: unknown } }).previous.outputValue,
    ).toBe(beforeOutputValue);
    expect(
      (payload as { current: { outputValue: unknown } }).current.outputValue,
    ).toBe(root.__outputValue__);
    expect(Object.isFrozen(payload)).toBe(true);
    expect(Object.isFrozen((payload as { current: object }).current)).toBe(
      false,
    );
    expect(Object.keys(events[0]).sort()).toEqual([
      'options',
      'payload',
      'type',
    ]);
  });

  it('07 freezes the payload before the first listener and retains the existing shallow scope', () => {
    const { root } = createDispatchTree({ type: 'string' });
    let first: unknown;
    subscribeFieldNode(root, (event) => {
      first = value(event);
      expect(Object.isFrozen(first)).toBe(true);
      expect(() =>
        Object.assign(first as object, { current: 'broken' }),
      ).toThrow();
    });
    subscribeFieldNode(root, (event) => expect(value(event)).toBe(first));
    dispatchSetValue(root, 'A');

    const conditional = createDispatchTree(
      {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          value: { type: 'string' },
        },
        if: { properties: { enabled: { const: true } }, required: ['enabled'] },
        then: { properties: { value: { minLength: 2 } } },
      },
      undefined,
      createTestValidator(),
    ).root;
    dispatchSetValue(conditional, { enabled: false, value: 'a' });
    const child = getDispatchChild(conditional, 'value');
    const previous = child.__schema__.schema;
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(child, (event) => events.push(event));
    dispatchSetValue(getDispatchChild(conditional, 'enabled'), true);
    const payload = events[0].payload?.[FieldNodeEventType.UpdateJsonSchema];
    expect(payload).toEqual({ previous, current: child.__schema__.schema });
    expect(Object.isFrozen(payload)).toBe(true);
  });

  it('08 keeps listener failures, global state and completion in order', () => {
    const { root, runtime } = createDispatchTree({ type: 'string' });
    dispatchSetValue(root, 'A');
    const seen: string[] = [];
    const failure = new Error('listener');
    runtime.onStateChange = () => seen.push('state-complete');
    subscribeFieldNode(root, (event) => {
      if (event.type & FieldNodeEventType.UpdateValue) {
        seen.push('value');
        dispatchSetState(root, { edited: true });
        throw failure;
      }
      if (event.type & FieldNodeEventType.UpdateState) seen.push('state');
      if (event.type & FieldNodeEventType.UpdateGlobalState) seen.push('global');
    });
    subscribeFieldNode(root, (event) => {
      if (event.type & FieldNodeEventType.UpdateValue) seen.push('second-value');
    });
    expect(() => dispatchSetValue(root, 'B')).toThrow(failure);
    expect(seen).toEqual([
      'value',
      'second-value',
      'state',
      'global',
      'state-complete',
    ]);
    expect(runtime.globalState).toEqual({ edited: true });
  });

  it('09 detects the read/subscribe gap without replay or baseline overwrite', () => {
    const { root } = createDispatchTree({ type: 'string' });
    dispatchSetValue(root, 'A');
    const before = readFieldNodeRevision(root, FieldNodeEventType.UpdateValue);
    commit(root, 'B');
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    expect(events).toHaveLength(0);
    expect(readFieldNodeRevision(root, FieldNodeEventType.UpdateValue)).toBe(before + 1);
    runDeliveryWaves(root);
    expect(value(events[0])).toEqual({ previous: 'A', current: 'B' });
  });
});
