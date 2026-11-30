import { describe, expect, it } from 'vitest';

import {
  FieldNodeEventType,
  accumulateGlobalStateDeltas,
  indexFieldNodeWarning,
  publishGlobalStateDeltas,
  updateFieldNodeNameAndPath,
} from '@/schema-form/core/engine/record';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../__tests__/fixtures/writeSettlementFixture';
import { settleFieldNodeItems } from '../../entries';
import { markCommitDeliveries } from '../../utils/commit/markCommitDeliveries';
import { getSettlementScratch } from '../../utils/scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../../utils/scratch/releaseSettlementScratch';
import { createSettlementContext } from '../../utils/settlement/createSettlementContext';
import { prunePerishedPaths } from '../../utils/transition/prunePerishedPaths';
import { writeFieldNode } from '../../utils/write/writeFieldNode';
import { rekeyArrayRuntimePaths } from '../utils/rekey/rekeyArrayRuntimePaths';

// filid:contract settle-array-integration
describe('array integration runtime stores', () => {
  it('58C-01 budget stop preserves earlier array-item injection errors in the bundle', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
        list: {
          type: 'array',
          items: {
            type: 'number',
            controls: { injectTo: () => ({ '/missing': 1 }) },
          },
        },
      },
      allOf: [
        {
          controls: { active: './a === "0"' },
          properties: { a: { type: 'boolean' } },
        },
        {
          controls: { active: './a !== "0"' },
          properties: { a: { type: 'string' } },
        },
      ],
    });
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
        details: expect.objectContaining({ sourcePath: '/list/1' }),
      }),
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.INJECT_TARGET_MISSING',
        details: expect.objectContaining({ sourcePath: '/list/0' }),
      }),
      expect.objectContaining({ code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED' }),
    ]);
  });

  it('35C-02 path-only facts deliver shifted descendants even without value/control changes', () => {
    const { root } = createTestTree({
      type: 'array',
      items: {
        type: 'object',
        properties: { n: { type: 'number' } },
      },
    });
    writeFieldNode(
      root,
      [{ n: 1 }, { n: 2 }],
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    const item = root.children![1];
    const leaf = item.__childrenByName__!.n;
    const scratch = getSettlementScratch(root.runtime);
    try {
      const context = createSettlementContext(
        root,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
        scratch,
      );
      for (const node of [item, leaf]) {
        const previous = node.path;
        updateFieldNodeNameAndPath(
          node,
          node === item ? '0' : node.name,
          node.__parent__,
        );
        context.pathChanges.push({ node, previous, current: node.path });
      }
      markCommitDeliveries(context);
      expect(
        item.__pendingDelivery__?.payload?.[FieldNodeEventType.UpdatePath],
      ).toEqual({ previous: '/1', current: '/0' });
      expect(
        leaf.__pendingDelivery__?.payload?.[FieldNodeEventType.UpdatePath],
      ).toEqual({ previous: '/1/n', current: '/0/n' });
    } finally {
      releaseSettlementScratch(scratch);
    }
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
      expect(runtime.nodeErrors?.has(node)).toBe(false);
      expect(runtime.validationErrors?.has(node)).toBe(false);
      expect(runtime.combinedErrors?.has(node)).toBe(false);
      expect(runtime.validationChangedNodes?.has(node)).toBe(false);
      expect(runtime.validationTargets?.has(node)).toBe(false);
      expect(runtime.validationPendingTargets?.has(node)).toBe(false);
    }
  });

  it('35C-09 warning data paths re-key collision-free and perish without changing chain history', () => {
    const { root } = createTestTree({
      type: 'array',
      items: { type: 'number' },
    });
    const runtime = root.runtime;
    const code = 'SCHEMA_FORM_WARNING.MISFIT';
    const oldKey = JSON.stringify([code, '/1/n', 3]);
    const newKey = JSON.stringify([code, '/0/n', 3]);
    // The perished item's key equals the shifted item's new key; the move must replace it, not collide.
    const removedKey = JSON.stringify([code, '/0/n', 3]);
    const record = {
      level: 'warning',
      code,
      path: '/1/n',
      message: 'mismatch',
      details: { path: '/1/n', innerPaths: ['/1/n/child'] },
    } as const;
    runtime.warningKeys = new Set([oldKey, removedKey, 'VALIDATOR_MISSING']);
    runtime.pendingWarningRecords = new Map([
      [oldKey, record],
      [
        removedKey,
        {
          ...record,
          path: '/0/n',
        },
      ],
    ]);
    indexFieldNodeWarning(runtime, oldKey, '/1/n');
    indexFieldNodeWarning(runtime, removedKey, '/0/n');
    runtime.chainOccurrences = [{ kind: 'record', record }];
    rekeyArrayRuntimePaths(runtime, '', [
      { previous: '/0' },
      { previous: '/1', current: '/0' },
    ]);
    expect(runtime.warningKeys.has(oldKey)).toBe(false);
    expect(runtime.warningKeys.has(newKey)).toBe(true);
    expect(runtime.warningKeys.has('VALIDATOR_MISSING')).toBe(true);
    expect(runtime.pendingWarningRecords.get(newKey)).toBe(record);
    expect(runtime.chainOccurrences).toEqual([{ kind: 'record', record }]);
    expect(record.path).toBe('/1/n');
    prunePerishedPaths(runtime, new Set(['/0']));
    expect(runtime.warningKeys.has(newKey)).toBe(false);
    expect(runtime.pendingWarningRecords.size).toBe(0);
    expect(runtime.chainOccurrences).toEqual([{ kind: 'record', record }]);
  });

  it('59C-01 58C-01 shared missing inject target keeps one error per item with sourcePath', () => {
    const { root } = createTestTree({
      type: 'array',
      items: {
        type: 'number',
        controls: { injectTo: () => ({ '/missing': 1 }) },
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
