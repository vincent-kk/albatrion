import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { createCandidateSourceRecord } from './fixtures/createCandidateSourceRecord';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

it.each(['destination', 'nested', 'direct-control'] as const)(
  'keeps the source of the prior kind while the %s array leaves and returns',
  (scene) => {
    const gate =
      scene === 'nested'
        ? '(../../../list)?.length < 2'
        : '(../../list)?.length < 2';
    const path = scene === 'nested' ? '../../../../kind' : '../../../kind';
    const array: BlueprintSchema =
      scene === 'direct-control'
        ? {
            type: 'array',
            controls: { active: gate },
            allOf: [
              {
                controls: { active: '../../kind === "string"' },
                items: { type: 'string' },
              },
              {
                controls: { active: '../../kind === "number"' },
                items: { type: 'number', default: 37 },
              },
            ],
          }
        : {
            type: 'array',
            controls: { active: gate },
            items: createCandidateSourceRecord(path, 37),
          };
    const item: BlueprintSchema =
      scene === 'nested'
        ? { type: 'object', properties: { values: array } }
        : array;
    const initial =
      scene === 'direct-control'
        ? ['live']
        : scene === 'nested'
          ? { values: [{ v: 'live' }] }
          : [{ v: 'live' }];
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        list: { type: 'array', prefixItems: [item, item] },
      },
    };
    runOnWaveReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { kind: 'string', list: [initial] });
      // The field is there under both kinds, so the number gets no default and does not read the kept text.
      const unread =
        scene === 'direct-control'
          ? [undefined]
          : scene === 'nested'
            ? { values: [{}] }
            : [{}];
      const kind = getDispatchNode(root, 'kind');
      const list = getDispatchNode(root, 'list');
      dispatchSetValue(kind, 'number');
      expect(list.__outputValue__).toEqual([unread]);
      dispatchSetValue(kind, 'string');
      dispatchInsert(list, 0, scene === 'nested' ? {} : []);
      const suffix =
        scene === 'direct-control'
          ? '/0'
          : scene === 'nested'
            ? '/values/0/v'
            : '/0/v';
      expect(readRetainedSlotSource(root, '/list/1' + suffix)).toBe('live');

      dispatchRemove(list, 0);
      dispatchSetValue(kind, 'number');
      expect(list.__outputValue__).toEqual([unread]);
      dispatchSetValue(kind, 'string');
      const names = suffix.slice(1).split('/');
      expect(getDispatchNode(list, '0', ...names).__value__).toBe('live');
    });
  },
);
