import { describe, expect, it } from 'vitest';

import {
  FieldNodeEventType,
  accumulateGlobalStateDeltas,
  publishGlobalStateDeltas,
} from '@/schema-form/core/engine/structures/record';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { rebuildRootExternalErrors } from '../../dispatch/utils/entry/utils/rebuildRootExternalErrors';
import {
  settleFieldNodeItems,
  settleFieldNodeMount,
} from '../processes/translate';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-array-integration
describe('array integration runtime stores', () => {
  it('58C-01 budget stop preserves earlier array-item injection errors in the bundle', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            inject: (value: unknown) =>
              typeof value === 'number' ? { '': value + 1 } : undefined,
          },
        },
        list: {
          type: 'array',
          items: {
            type: 'number',
            controls: { inject: () => ({ '/missing/@': 1 }) },
          },
        },
      },
    });
    // A loaded value is protected, so only a write after the load starts the loop.
    settleFieldNodeMount(root, undefined);
    let caught: unknown;
    try {
      writeSettlementFixture(
        root,
        { a: 0, list: [1, 2] },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
    } catch (error) {
      caught = error;
    }
    if (!(caught instanceof SchemaFormError))
      throw new Error('Missing settlement errors');
    expect(caught.code).toBe('SCHEMA_FORM_ERROR.MULTIPLE_ERRORS');
    expect(caught.details.errors).toEqual([
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.INJECT_TARGET_MISSING',
        details: expect.objectContaining({ sourcePath: '/list/0' }),
      }),
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.INJECT_TARGET_MISSING',
        details: expect.objectContaining({ sourcePath: '/list/1' }),
      }),
      expect.objectContaining({ code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED' }),
    ]);
  });

  it('43C-01 pop/remove subtract touched/edited items and descendants from global counts', () => {
    for (const kind of ['pop', 'remove'] as const) {
      const { root } = createTestTree({
        type: 'array',
        items: {
          type: 'object',
          properties: { n: { type: 'number' } },
        },
      });
      writeSettlementFixture(
        root,
        [{ n: 1 }, { n: 2 }],
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      const item = root.children![kind === 'pop' ? 1 : 0];
      const leaf = item.__childrenByName__!.n;
      item.__state__ = { touched: true };
      leaf.__state__ = { edited: true };
      const deltas = new Map<string, number>();
      for (const node of [item, leaf]) {
        accumulateGlobalStateDeltas(deltas, {}, node.__state__);
        node.__deliveryPreviousState__ = node.__state__;
        node.__deliveryChanges__ |= FieldNodeEventType.UpdateState;
      }
      publishGlobalStateDeltas(root, deltas);
      expect(root.runtime.globalState).toEqual({ touched: true, edited: true });
      settleFieldNodeItems(
        root,
        kind === 'pop' ? { kind } : { kind, index: 0 },
      );
      expect(root.runtime.globalState).toEqual({});
      expect(root.runtime.globalStateCounts.get('touched') ?? 0).toBe(0);
      expect(root.runtime.globalStateCounts.get('edited') ?? 0).toBe(0);
    }
  });

  it('35C-09 deletes perished descendants from delivery/watch/error/event stores', () => {
    const { root } = createTestTree({
      type: 'array',
      items: {
        type: 'object',
        properties: { n: { type: 'number', controls: { watch: ['.'] } } },
      },
    });
    writeSettlementFixture(
      root,
      [{ n: 1 }],
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const item = root.children![0];
    const leaf = item.__childrenByName__!.n;
    const runtime = root.runtime;
    for (const node of [item, leaf]) {
      (runtime.nodeErrors ??= new Map()).set(node, [{ dataPath: node.path }]);
      (runtime.validationErrors ??= new Map()).set(node, [
        { dataPath: node.path },
      ]);
      (runtime.combinedErrors ??= new Map()).set(node, { errors: [] });
      (runtime.validationChangedNodes ??= new Set()).add(node);
      (runtime.validationTargets ??= new Set()).add(node);
      (runtime.validationPendingTargets ??= new Set()).add(node);
      (runtime.queuedNonSettleEvents ??= new Set()).add(node);
      node.__pendingNonSettleDelivery__ = { type: 1 };
      (runtime.revisionNodes ??= new Set()).add(node);
      node.__pendingRevisionMask__ = 1;
      runtime.deliveries!.add(node);
      node.__pendingDelivery__ = { type: 1 };
    }
    expect(runtime.deliveryWatchIndex?.allNodes.has(leaf)).toBe(true);
    settleFieldNodeItems(root, { kind: 'clear' });
    for (const node of [item, leaf]) {
      expect(node.__deliveryChanges__).toBe(0);
      expect(node.__deliveryPreviousState__).toBeUndefined();
      expect(node.__deliveryWatchValues__).toBeUndefined();
      expect(node.__pendingDelivery__).toBeUndefined();
      expect(node.__pendingNonSettleDelivery__).toBeUndefined();
      expect(runtime.deliveryWatchIndex?.allNodes.has(node)).toBe(false);
      expect(runtime.deliveries?.has(node)).toBe(false);
      expect(runtime.revisionNodes?.has(node)).toBe(false);
      expect(node.__pendingRevisionMask__).toBe(0);
      expect(runtime.queuedNonSettleEvents?.has(node)).toBe(false);
      expect(runtime.validationErrors?.has(node)).toBe(false);
      expect(runtime.combinedErrors?.has(node)).toBe(false);
      expect(runtime.validationChangedNodes?.has(node)).toBe(false);
      expect(runtime.validationTargets?.has(node)).toBe(false);
      expect(runtime.validationPendingTargets?.has(node)).toBe(false);
    }
    // The errors a field held as it left end where the form's list is rebuilt, because the list can hold them too.
    rebuildRootExternalErrors(root);
    expect(runtime.pendingExternalErrorNodes).toBeUndefined();
    for (const node of [item, leaf]) {
      expect(runtime.nodeErrors?.has(node)).toBe(false);
      expect(runtime.externalContributions?.has(node)).toBe(false);
    }
  });

  it('59C-01 58C-01 shared missing inject target keeps one error per item with sourcePath', () => {
    const { root } = createTestTree({
      type: 'array',
      items: {
        type: 'number',
        controls: { inject: () => ({ '/missing/@': 1 }) },
      },
    });
    let caught: unknown;
    try {
      writeSettlementFixture(
        root,
        [1, 2, 3],
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SchemaFormError);
    if (!(caught instanceof SchemaFormError))
      throw new Error('Missing settlement error');
    expect(caught.code).toBe(FormErrorCode.MultipleErrors);
    expect(caught.details.errors).toHaveLength(3);
    expect(caught.details.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: FormErrorCode.InjectTargetMissing,
          details: expect.objectContaining({ sourcePath: '/2' }),
        }),
        expect.objectContaining({
          code: FormErrorCode.InjectTargetMissing,
          details: expect.objectContaining({ sourcePath: '/1' }),
        }),
        expect.objectContaining({
          code: FormErrorCode.InjectTargetMissing,
          details: expect.objectContaining({ sourcePath: '/0' }),
        }),
      ]),
    );
  });
});
