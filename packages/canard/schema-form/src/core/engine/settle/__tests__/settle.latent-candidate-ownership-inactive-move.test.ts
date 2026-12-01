import { expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../blueprint';
import { SettlementRecord } from '../utils/modelState/SettlementRecord';
import {
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
} from '../../write';
import { compareOwnedSources } from './fixtures/compareOwnedSources';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { runOnStepReference } from './fixtures/runOnStepReference';

it.each(['insert', 'remove'] as const)(
  '%s moves the last committed source into an inactive tuple tail position',
  (operation) => {
    const item: BlueprintSchema = {
      type: 'object',
      controls: {
        active:
          operation === 'remove'
            ? '(../../list)?.length > 3'
            : '(../../list)?.length < 5',
      },
      allOf: [
        {
          controls: { active: '../../kind === "string"' },
          properties: { v: { type: 'string' } },
        },
        {
          controls: { active: '../../kind === "number"' },
          properties: { v: { type: 'number', default: 37 } },
        },
      ],
    };
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        list: { type: 'array', prefixItems: [{ type: 'null' }], items: item },
      },
    };
    runOnStepReference(schema, () => {
      const { root, runtime } = createDispatchTree(schema);
      dispatchMount(root, {
        kind: 'string',
        list: [null, { v: 'first' }, { v: 'second' }, { v: 'third' }],
      });
      const list = getDispatchNode(root, 'list');
      const kind = getDispatchNode(root, 'kind');
      const sourceAt = (index: number) =>
        getDispatchNode(list, String(index), 'v');
      expect([1, 2, 3].map((index) => sourceAt(index).source)).toEqual([
        'first',
        'second',
        'third',
      ]);
      dispatchSetValue(kind, 'number');
      expect([1, 2, 3].map((index) => sourceAt(index).source)).toEqual([
        37, 37, 37,
      ]);
      dispatchSetValue(kind, 'none');
      if (operation === 'insert') dispatchInsert(list, 1, {});
      else dispatchRemove(list, 1);
      const destinations = operation === 'insert' ? [2, 3, 4] : [1, 2];
      for (const index of destinations) {
        const path = `/list/${index}/v`;
        expect(
          list.__childrenByName__?.[String(index)] === undefined,
        ).toBe(true);
        expect(readRetainedSlotSource(root, path, 'number')).toBe(37);
        expect(readRetainedSlotSource(root, path, 'string')).toBeUndefined();
      }
      const settlement = runtime.settlementState;
      if (!(settlement instanceof SettlementRecord))
        throw new Error('Expected a mounted settlement');
      compareOwnedSources(settlement.state);
      if (operation === 'insert') dispatchRemove(list, 1);
      else dispatchPush(list, {});
      const restored = operation === 'insert' ? [1, 2, 3] : [1, 2];
      dispatchSetValue(kind, 'string');
      expect(restored.map((index) => sourceAt(index).source)).toEqual(
        restored.map(() => undefined),
      );
      dispatchSetValue(kind, 'number');
      expect(restored.map((index) => sourceAt(index).source)).toEqual(
        restored.map(() => 37),
      );
    });
  },
);
