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
import { runOnStepReference } from './fixtures/runOnStepReference';

it.each(['destination', 'nested', 'direct-control'] as const)(
  'discards the prior kind when the %s array exits during its move settlement',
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
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { kind: 'string', list: [initial] });
      const expected =
        scene === 'direct-control'
          ? [37]
          : scene === 'nested'
            ? { values: [{ v: 37 }] }
            : [{ v: 37 }];
      const kind = getDispatchNode(root, 'kind');
      const list = getDispatchNode(root, 'list');
      dispatchSetValue(kind, 'number');
      expect(list.__outputValue__).toEqual([expected]);
      dispatchSetValue(kind, 'string');
      dispatchInsert(list, 0, scene === 'nested' ? {} : []);
      const suffix =
        scene === 'direct-control'
          ? '/0'
          : scene === 'nested'
            ? '/values/0/v'
            : '/0/v';
      const pathAtExit = '/list/1' + suffix;
      expect(
        readRetainedSlotSource(root, pathAtExit, 'number'),
      ).toBeUndefined();
      expect(readRetainedSlotSource(root, pathAtExit, 'string')).toBe(
        scene === 'direct-control' ? null : undefined,
      );

      dispatchRemove(list, 0);
      dispatchSetValue(kind, 'number');
      expect(list.__outputValue__).toEqual([expected]);
      dispatchSetValue(kind, 'string');
      const names = suffix.slice(1).split('/');
      expect(getDispatchNode(list, '0', ...names).__value__).toBeUndefined();
    });
  },
);
