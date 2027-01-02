import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  subscribeFieldNode,
} from '@/schema-form/core/engine/processes/dispatch';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { replayArrayEdits } from './fixtures/replayArrayEdits';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

afterEach(() => vi.restoreAllMocks());

describe('extras-only static array appends', () => {
  it.each(['empty', 'undefined and NaN', 'sparse'])(
    'matches all general-path deliveries from an %s source',
    (scene) => {
      const input = scene === 'empty' ? [] : [1, undefined, NaN];
      if (scene === 'sparse') delete input[1];
      const payload = { untouched: [3, 4] };
      const before = structuredClone(input);
      const { candidate } = replayArrayEdits(
        { type: 'array' },
        input,
        [
          { apply: (root) => dispatchPush(root, payload), append: true },
          {
            apply: (root) =>
              dispatchInsert(root, root.__itemCount__, undefined),
            append: true,
          },
          { apply: (root) => dispatchPush(root, 9), append: true },
        ],
        undefined,
        runOnWaveReference,
      );
      expect(input).toStrictEqual(before);
      expect(payload).toEqual({ untouched: [3, 4] });
      expect(candidate.__value__).toEqual([...input, payload, undefined, 9]);
    },
  );

  it('matches host and ancestor deliveries for nested append and insertion', () => {
    replayArrayEdits(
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
      runOnWaveReference,
    );
  });

  it('reuses empty children and publishes changed extras with the original load data', () => {
    const { root } = createDispatchTree({ type: 'array' });
    dispatchMount(root, [1, 2]);
    const children = root.children;
    const extras = root.extras;
    const value = root.__value__;
    const revision =
      root.__revisionLedger__[FieldNodeEventType.UpdateChildren] ?? 0;
    const delivered: number[] = [];
    subscribeFieldNode(root, ({ type }) => delivered.push(type));
    dispatchPush(root, 3);
    expect(root.children).toBe(children);
    expect(root.children).toEqual([]);
    expect(root.extras).not.toBe(extras);
    expect(root.__value__).not.toBe(value);
    expect(children).toEqual([]);
    expect(extras).toEqual([1, 2]);
    expect(value).toEqual([1, 2]);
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
});
