import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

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
    runOnWaveReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, {
        kind: 'string',
        list: [null, { v: 'first' }, { v: 'second' }, { v: 'third' }],
      });
      const list = getDispatchNode(root, 'list');
      const kind = getDispatchNode(root, 'kind');
      const sourceAt = (index: number) =>
        getDispatchNode(list, String(index), 'v');
      const words = ['first', 'second', 'third'];
      /** The field is there under both kinds: it keeps the word, and a number shows none and gets no default. */
      const expectWords = (positions: number[], kept: string[], shown: boolean) => {
        const fields = positions.map(sourceAt);
        expect(fields.map(({ source }) => source)).toEqual(kept);
        expect(fields.map((field) => field.__value__)).toEqual(
          kept.map((word) => (shown ? word : undefined)),
        );
      };
      expectWords([1, 2, 3], words, true);
      dispatchSetValue(kind, 'number');
      expectWords([1, 2, 3], words, false);
      dispatchSetValue(kind, 'none');
      if (operation === 'insert') dispatchInsert(list, 1, {});
      else dispatchRemove(list, 1);
      const destinations = operation === 'insert' ? [2, 3, 4] : [1, 2];
      for (const index of destinations) {
        expect(
          list.__childrenByName__?.[String(index)] === undefined,
        ).toBe(true);
      }
      if (operation === 'insert') dispatchRemove(list, 1);
      else dispatchPush(list, {});
      const restored = operation === 'insert' ? [1, 2, 3] : [1, 2];
      dispatchSetValue(kind, 'string');
      const kept = operation === 'insert' ? words : words.slice(1);
      expectWords(restored, kept, true);
      dispatchSetValue(kind, 'number');
      expectWords(restored, kept, false);
    });
  },
);
