import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { FieldNodeEventType } from '@/schema-form/core/engine/record';
import {
  dispatchBatch,
  dispatchInsert,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  subscribeFieldNode,
} from '@/schema-form/core/engine/write';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { attachRecordSettlement } from '../entries/utils/state/attachRecordSettlement';
import { compareArrayAppend } from './fixtures/compareArrayAppend';

afterEach(() => vi.restoreAllMocks());

describe('extras-only static array appends', () => {
  it.each(['empty', 'undefined and NaN', 'sparse'])(
    'matches all general-path deliveries from an %s source',
    (scene) => {
      const input = scene === 'empty' ? [] : [1, undefined, NaN];
      if (scene === 'sparse') delete input[1];
      const payload = { untouched: [3, 4] };
      const before = structuredClone(input);
      const { candidate } = compareArrayAppend({ type: 'array' }, input, [
        { apply: (root) => dispatchPush(root, payload), append: true },
        {
          apply: (root) => dispatchInsert(root, root.__itemCount__, undefined),
          append: true,
        },
        { apply: (root) => dispatchPush(root, 9), append: true },
      ]);
      expect(input).toStrictEqual(before);
      expect(payload).toEqual({ untouched: [3, 4] });
      expect(candidate.__value__).toEqual([...input, payload, undefined, 9]);
    },
  );

  it('matches host and ancestor deliveries for nested append and insertion', () => {
    compareArrayAppend(
      { type: 'object', properties: { list: { type: 'array' } } },
      { list: [1, 2] },
      [
        {
          apply: (root) => dispatchPush(root.__childrenByName__!.list, 3),
          append: true,
        },
        {
          apply: (root) => dispatchInsert(root.__childrenByName__!.list, 3, 4),
          append: true,
        },
      ],
      (root) => root.__childrenByName__!.list,
    );
  });

  it('reuses empty children and publishes changed extras and snapshot', () => {
    const { root } = createDispatchTree({ type: 'array' });
    dispatchMount(root, [1, 2]);
    const children = root.children;
    const extras = root.extras;
    const value = root.__value__;
    const { state } = attachRecordSettlement(root);
    const snapshot = state.loadSnapshot;
    const revision =
      root.__revisionLedger__[FieldNodeEventType.UpdateChildren] ?? 0;
    const delivered: number[] = [];
    subscribeFieldNode(root, ({ type }) => delivered.push(type));
    dispatchPush(root, 3);
    expect(root.children).toBe(children);
    expect(root.children).toEqual([]);
    expect(root.extras).not.toBe(extras);
    expect(root.__value__).not.toBe(value);
    expect(state.loadSnapshot).not.toBe(snapshot);
    expect(children).toEqual([]);
    expect(extras).toEqual([1, 2]);
    expect(value).toEqual([1, 2]);
    expect(snapshot).toEqual([1, 2]);
    expect(
      delivered.some((type) => type & FieldNodeEventType.UpdateChildren),
    ).toBe(false);
    expect(delivered).toEqual([
      FieldNodeEventType.UpdateValue | FieldNodeEventType.RequestRefresh,
    ]);
    expect(
      root.__revisionLedger__[FieldNodeEventType.UpdateChildren] ?? 0,
    ).toBe(revision);
  });

  it('keeps dense append snapshots equivalent when the old snapshot is sparse', () => {
    const snapshot = new Array<string | undefined>(3);
    snapshot[1] = 'saved';
    const { candidate } = compareArrayAppend(
      { type: 'array' },
      [1, 2, 3],
      [
        {
          apply: (root) => {
            attachRecordSettlement(root).state.loadSnapshot = snapshot;
          },
          append: false,
        },
        { apply: (root) => dispatchPush(root, 4), append: true },
      ],
    );
    expect(attachRecordSettlement(candidate).state.loadSnapshot).toStrictEqual([
      undefined,
      'saved',
      undefined,
      4,
    ]);
    expect(Object.keys(snapshot)).toEqual(['1']);
  });

  it.each(['tuple tail', 'omitTrailingEmpty', 'whole source', 'batch', 'load'])(
    'retains the %s exclusion',
    (scene) => {
      const schema: BlueprintSchema = {
        type: 'array',
        ...(scene === 'tuple tail'
          ? { prefixItems: [{ type: 'number' }] }
          : {}),
        ...(scene === 'omitTrailingEmpty'
          ? { options: { omitTrailingEmpty: true } }
          : {}),
      };
      compareArrayAppend(schema, scene === 'whole source' ? 'source' : [1], [
        {
          apply: (root) => {
            if (scene === 'batch')
              return dispatchBatch(root, () => dispatchPush(root, 2));
            if (scene === 'load') return dispatchMount(root, [1, 2]);
            return dispatchPush(root, 2);
          },
          append: false,
        },
      ]);
    },
  );

  it('retains gates and does not widen pop admission', () => {
    compareArrayAppend(
      {
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          list: { type: 'array', controls: { active: '../flag' } },
        },
      },
      { flag: true, list: [1] },
      [
        {
          apply: (root) => dispatchPush(root.__childrenByName__!.list, 2),
          append: false,
        },
      ],
      (root) => root.__childrenByName__!.list,
    );
    compareArrayAppend(
      { type: 'array' },
      [1],
      [{ apply: (root) => dispatchPop(root), append: false }],
    );
  });
});
