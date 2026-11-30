import { describe, expect, it, vi } from 'vitest';

import {
  EMPTY_REVISION_LEDGER,
  FieldNodeEventType,
  FieldNodeRequestType,
  markFieldNodeEvent,
} from '@/schema-form/core/engine/record';
import { FieldNodeState } from '@/schema-form/core/engine/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeSubtreeReset as resetFieldNodeSubtree,
} from '../entries';
import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-delivery
describe('settlement delivery ledger', () => {
  it('LANDING-170 keeps request aliases and omits retired commands', () => {
    expect(FieldNodeRequestType.Refresh).toBe(
      FieldNodeEventType.RequestRefresh,
    );
    expect(FieldNodeRequestType.Remount).toBe(
      FieldNodeEventType.RequestRemount,
    );
    expect(Object.keys(FieldNodeEventType)).not.toContain('RequestEmitChange');
    expect(Object.keys(FieldNodeEventType)).not.toContain('RequestInjection');
  });

  it('EVENT-006 and EVENT-007 mark changed nodes and raise each delivered bit once per commit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    expect(root.__revisionLedger__).toBe(EMPTY_REVISION_LEDGER);
    expect(Object.isFrozen(root.__revisionLedger__)).toBe(true);
    writeFieldNode(
      root,
      { a: 'first', b: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__revisionLedger__).not.toBe(EMPTY_REVISION_LEDGER);
    const a = root.__childrenByName__!.a;
    const b = root.__childrenByName__!.b;
    const previous = a.__revisionLedger__[FieldNodeEventType.UpdateValue] ?? 0;
    writeFieldNode(
      root,
      { a: 'second', b: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      (a.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.UpdateValue,
    ).toBe(FieldNodeEventType.UpdateValue);
    expect(a.__revisionLedger__[FieldNodeEventType.UpdateValue]).toBe(
      previous + 1,
    );
    expect(b.__revisionLedger__[FieldNodeEventType.UpdateValue]).toBe(1);
  });

  it('WRITE-096 carries old and new value references and the caller replacement source', () => {
    const { root } = createTestTree({ type: 'string' });
    writeFieldNode(
      root,
      'old',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root,
      'new',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const event = root.__pendingDelivery__;
    expect(event?.payload?.[FieldNodeEventType.UpdateValue]).toEqual({
      previous: 'old',
      current: 'new',
    });
    expect(event?.options?.[FieldNodeEventType.UpdateValue]).toEqual({
      source: FieldNodeWriteKind.CallerReplace,
    });
  });

  it('EVENT-023 carries both value and outputValue for a host value', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        value: { type: 'string' },
      },
    });
    writeFieldNode(
      root,
      { value: 'old' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const previous = {
      value: root.__value__,
      outputValue: root.__outputValue__,
    };
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root,
      { value: 'new' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      root.__pendingDelivery__?.payload?.[FieldNodeEventType.UpdateValue],
    ).toEqual({
      previous,
      current: {
        value: root.__value__,
        outputValue: root.__outputValue__,
      },
    });
  });

  it('EVENT-006 includes a pending signal and EVENT-007 bumps its bit once', () => {
    const { root } = createTestTree({ type: 'string' });
    writeFieldNode(
      root,
      'same',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    markFieldNodeEvent(root, FieldNodeEventType.RequestFocus);
    writeFieldNode(
      root,
      'same',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__pendingDelivery__?.type).toBe(
      FieldNodeEventType.RequestFocus,
    );
    expect(root.__revisionLedger__[FieldNodeEventType.RequestFocus]).toBe(1);
    writeFieldNode(
      root,
      'same',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__revisionLedger__[FieldNodeEventType.RequestFocus]).toBe(1);
  });

  it('EVENT-060 records an automatic derived write as its own source', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    });
    writeFieldNode(
      root,
      { source: 'A' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.target;
    expect(target.__value__).toBe('A');
    expect(
      target.__pendingDelivery__?.options?.[FieldNodeEventType.UpdateValue],
    ).toEqual({ source: FieldNodeWriteKind.Automatic });
  });

  it('EVENT-039 and EVENT-071 refresh every loaded node and only changed non-load descendants', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { a: 'one', b: 'same' }, WriteOption.Overwrite);
    const a = root.__childrenByName__!.a;
    const b = root.__childrenByName__!.b;
    expect(
      (root.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.RequestRefresh,
    ).toBe(FieldNodeEventType.RequestRefresh);
    expect(
      (a.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.RequestRefresh,
    ).toBe(FieldNodeEventType.RequestRefresh);
    expect(
      (b.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.RequestRefresh,
    ).toBe(FieldNodeEventType.RequestRefresh);
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root,
      { a: 'two', b: 'same' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      (a.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.RequestRefresh,
    ).toBe(FieldNodeEventType.RequestRefresh);
    expect(
      (b.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.RequestRefresh,
    ).toBe(0);
    expect(
      (root.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.RequestRefresh,
    ).toBe(0);
  });

  it('EVENT-071 and SETTLE-049 refresh an injection target outside the loaded subtree', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        left: {
          type: 'object',
          properties: {
            source: {
              type: 'string',
              controls: {
                injectTo: (value: unknown) => ({
                  '../../leftTarget': `left:${value}`,
                }),
              },
            },
          },
        },
        rightSource: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) => ({
              '../rightTarget': `right:${value}`,
            }),
          },
        },
        leftTarget: { type: 'string' },
        rightTarget: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(
      root,
      { left: { source: 'A' }, rightSource: 'B' },
      WriteOption.Overwrite,
    );
    const left = root.__childrenByName__!.left;
    const instance = left.__childrenByName__!['source'];
    const leftTarget = root.__childrenByName__!.leftTarget;
    const rightTarget = root.__childrenByName__!.rightTarget;
    writeFieldNode(
      leftTarget,
      'manual-left',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      rightTarget,
      'manual-right',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    const targetRevision =
      leftTarget.__revisionLedger__[FieldNodeEventType.RequestRefresh] ?? 0;
    const sourceRevision =
      instance.__revisionLedger__[FieldNodeEventType.RequestRefresh] ?? 0;

    resetFieldNodeSubtree(left, WriteOption.Overwrite);

    expect(leftTarget.source).toBe('left:A');
    expect(
      (leftTarget.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.RequestRefresh,
    ).toBe(FieldNodeEventType.RequestRefresh);
    expect(
      leftTarget.__revisionLedger__[FieldNodeEventType.RequestRefresh],
    ).toBe(targetRevision + 1);
    expect(instance.source).toBe('A');
    expect(instance.__revisionLedger__[FieldNodeEventType.RequestRefresh]).toBe(
      sourceRevision + 1,
    );
    expect(rightTarget.source).toBe('manual-right');
    expect(
      (rightTarget.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.RequestRefresh,
    ).toBe(0);
  });

  it('EVENT-071 and SETTLE-049 omit Refresh when an outside injection leaves source unchanged', () => {
    const injectTo = vi.fn(() => ({ '../../target': 'injected' }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        group: {
          type: 'object',
          properties: {
            source: { type: 'string', controls: { injectTo } },
          },
        },
        target: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(
      root,
      { group: { source: 'A' } },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.target;
    const revision =
      target.__revisionLedger__[FieldNodeEventType.RequestRefresh];
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();

    resetFieldNodeSubtree(
      root.__childrenByName__!.group,
      WriteOption.Overwrite,
    );

    expect(injectTo).toHaveBeenCalledTimes(2);
    expect(target.source).toBe('injected');
    expect(
      (target.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.RequestRefresh,
    ).toBe(0);
    expect(target.__revisionLedger__[FieldNodeEventType.RequestRefresh]).toBe(
      revision,
    );
  });

  it('EVENT-064 reports effective schema references separately from computed properties', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        value: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: { properties: { value: { minLength: 2 } } },
    });
    writeFieldNode(
      root,
      { enabled: false, value: 'a' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const value = root.__childrenByName__!.value;
    const previous = value.__schema__;
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const payload =
      value.__pendingDelivery__?.payload?.[FieldNodeEventType.UpdateJsonSchema];
    expect(payload).toEqual({
      previous: previous.schema,
      current: value.__schema__.schema,
    });
    expect(Object.isFrozen(payload)).toBe(
      process.env.NODE_ENV !== 'production',
    );
    expect(
      (value.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.UpdateControlledProperties,
    ).toBe(0);
  });

  it('EVENT-043 marks root diagnostics only when a commit changes them', () => {
    const { root } = createTestTree({ type: 'string' });
    writeFieldNode(
      root,
      'first',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      (root.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.UpdateDiagnostics,
    ).toBe(0);
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root,
      'second',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      (root.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.UpdateDiagnostics,
    ).toBe(0);
    root.runtime.diagnostics = { status: 'degraded', cause: 'budget' };
    writeFieldNode(
      root,
      'third',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      (root.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.UpdateDiagnostics,
    ).toBe(FieldNodeEventType.UpdateDiagnostics);
  });

  it('EVENT-066 marks child shape changes even when a conditional value stays empty', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: { properties: { extra: { type: 'string' } } },
    });
    writeFieldNode(
      root,
      { enabled: false },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      (root.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.UpdateChildren,
    ).toBe(FieldNodeEventType.UpdateChildren);
  });

  it('EVENT-066 marks resetInteraction as UpdateState in the same commit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        target: { type: 'string', controls: { resetInteraction: '../clear' } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { clear: false, target: 'X' },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.target;
    target.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root.__childrenByName__!.clear,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      (target.__pendingDelivery__?.type ?? 0) & FieldNodeEventType.UpdateState,
    ).toBe(FieldNodeEventType.UpdateState);
  });

  it('28C-07 marks computed properties when watched emitted values change', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        watcher: { type: 'string', controls: { watch: ['../source'] } },
      },
    });
    writeFieldNode(
      root,
      { source: 'old', watcher: 'fixed' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const watcher = root.__childrenByName__!.watcher;
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root.__childrenByName__!['source'],
      'new',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      (watcher.__pendingDelivery__?.type ?? 0) &
        FieldNodeEventType.UpdateControlledProperties,
    ).toBe(FieldNodeEventType.UpdateControlledProperties);
  });
});
