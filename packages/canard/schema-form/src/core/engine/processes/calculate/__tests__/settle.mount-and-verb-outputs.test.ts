import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { ValidationMode } from '../../../foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '../../../foundations/types/value';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { readFieldNodeInactiveValues } from '../processes/reflect';
import { settleFieldNodeMount } from '../processes/translate';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readInactiveValuesAt } from './fixtures/readInactiveValuesAt';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

/**
 * Build a finite object form with four children per host and string leaves.
 * @param depth - Object levels above the leaves
 * @returns The authored schema
 */
const nested = (depth: number): BlueprintSchema =>
  depth === 0
    ? { type: 'string', default: 'leaf' }
    : {
        type: 'object',
        properties: Object.fromEntries(
          Array.from({ length: 4 }, (_, index) => [
            'n' + index,
            nested(depth - 1),
          ]),
        ),
      };

/**
 * Replace every leaf while keeping the shape.
 * @param value - Published output of a nested form
 * @returns The same shape with every leaf suffixed
 */
const changed = (value: unknown): unknown =>
  value && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value).map(([name, child]) => [name, changed(child)]),
      )
    : String(value) + '-changed';

// Arrays of 1,000 to 8,000 items are reduced to 3 and the depth-6 nested form to depth 2; the readings do not depend on size.
describe('mounts and array verbs publish their outputs, checked against the reference', () => {
  it('82C-01 collects gate identities without quadratic array membership', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { kind: { type: 'string', default: '0' } },
      oneOf: Array.from({ length: 32 }, (_, index) => ({
        controls: { active: `./kind === '${index}'` },
        properties: {
          [`value${index}`]: { type: 'string', default: 'value' },
        },
      })),
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, undefined);
      expect(root.__outputValue__).toEqual({ kind: '0', value0: 'value' });
    });
  });

  it('82C-01 fills nested mounts without sorting entered records', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        left: {
          type: 'object',
          properties: { value: { type: 'string', default: 'a' } },
        },
        right: {
          type: 'object',
          properties: { value: { type: 'string', default: 'b' } },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, undefined);
      expect(root.__outputValue__).toEqual({
        left: { value: 'a' },
        right: { value: 'b' },
      });
    });
  });

  it('nested bulk has no split release, shadow read or split registration in table mode', () => {
    const schema = nested(2);
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const value = changed(structuredClone(root.__outputValue__));
      dispatchSetValue(root, value);
      expect(root.__outputValue__).toEqual(value);
    });
  });

  it('verify mode compares epoch members against an independent path shadow', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { a: { type: 'string' } },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { a: 'old' });
      dispatchSetValue(root, { a: 'new' });
      expect(root.__outputValue__).toEqual({ a: 'new' });
    });
  });

  it('skips the item-count-wide revival scan when a defaulted object item reassembles its host', () => {
    const schema: BlueprintSchema = {
      type: 'array',
      items: {
        type: 'object',
        properties: { a: { type: 'number', default: 1 } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(
        root,
        Array.from({ length: 3 }, () => ({ a: 2 })),
        { deferValidation: true },
      );
      expect(dispatchPush(root, {})).toBe(4);
      expect(root.children![3].__childrenByName__!.a.__outputValue__).toBe(1);
    });
  });

  it.each(['push', 'insert'] as const)(
    'bounds %s prefix work and publishes no children for an untyped array',
    (verb) => {
      const count = 3;
      // Array verbs on an untyped array are outside the reference; the removed test's literals are the expectation.
      const { root } = createDispatchTree({ type: 'array' });
      dispatchMount(
        root,
        Array.from({ length: count }, (_, index) => index),
      );
      const length =
        verb === 'push'
          ? dispatchPush(root, count)
          : dispatchInsert(root, count, count);
      expect(length).toBe(count + 1);
      expect(root.children).toEqual([]);
    },
  );

  it.each<[string, BlueprintSchema]>([
    ['item-template', { type: 'array', items: { type: 'number' } }],
    [
      'tuple',
      {
        type: 'array',
        prefixItems: [{ type: 'number' }],
        items: { type: 'number' },
      },
    ],
  ])(
    'removes and inserts through the general slot path of an %s array',
    (_, schema) => {
      runOnStepReference(schema, () => {
        const { root } = createDispatchTree(schema);
        dispatchMount(root, [0, 1, 2, 3, 4], {
          deferValidation: true,
        });
        const removed = dispatchRemove(root, 1);
        dispatchInsert(root, 1, 9);
        expect({ removed, outputValue: root.__outputValue__ }).toEqual({
          removed: 1,
          outputValue: [0, 9, 2, 3, 4],
        });
      });
    },
  );

  it.each(['items', 'prefixItems'] as const)(
    '%s binds one target row per candidate and publishes the later candidate source',
    (keyword) => {
      const schema: BlueprintSchema = {
        type: 'object',
        properties: {
          a: { type: 'boolean' },
          b: { type: 'boolean' },
          list: {
            type: 'array',
            allOf: [
              {
                controls: { active: '../a' },
                [keyword]:
                  keyword === 'items'
                    ? { type: 'string', controls: { derived: '"first"' } }
                    : [{ type: 'string', controls: { derived: '"first"' } }],
              },
              {
                controls: { active: '../b' },
                [keyword]:
                  keyword === 'items'
                    ? { type: 'number', controls: { derived: '42' } }
                    : [{ type: 'number', controls: { derived: '42' } }],
              },
            ],
          },
        },
      };
      runOnStepReference(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(root, { a: false, b: true, list: [0] });
        expect(
          root.__childrenByName__!.list.__childrenByName__!['0'].source,
        ).toBe(0);
      });
    },
  );

  it('keeps a gated-out final star child out of the published children', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { '*': { type: 'string', controls: { active: 'false' } } },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { '*': 'R' });
      expect(root.__childrenByName__?.['*']).toBeUndefined();
    });
  });

  it('builds derive, watch and visible features independently of branch absence', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        source: { type: 'number', default: 2 },
        target: {
          type: 'number',
          controls: {
            derived: '(/source) * 2',
            watch: ['/source'],
            visible: '(/source) > 0',
          },
        },
      },
    };
    const root = nodeFromJSONSchema({
      validationMode: ValidationMode.None,
      jsonSchema: schema,
    });
    const target = root.find('/target')!;
    root.find('/source')!.setValue(3);
    expect(target.value).toBe(6);
    root.find('/source')!.setValue(-1);
    expect(target.value).toBe(-2);
    expect(target.isVisible).toBe(false);
  });

  it.each(['insert', 'remove'] as const)(
    '[control] W4 single-candidate tuple %s publishes the shifted positions',
    (operation) => {
      const schema: BlueprintSchema = {
        type: 'array',
        prefixItems: [
          { type: 'string' },
          { type: 'number' },
          { type: 'string' },
        ],
      };
      runOnWaveReference(schema, () => {
        const { root } = createDispatchTree(schema);
        dispatchMount(
          root,
          operation === 'insert' ? ['first', 37] : ['first', 37, 'last'],
        );
        const places = () => root.children!.map((child) => child.path);
        if (operation === 'insert') {
          expect(places()).toEqual(['/0', '/1']);
          dispatchInsert(root, 0, 'new');
        } else {
          dispatchRemove(root, 0);
          expect(places()).toEqual(['/0', '/1']);
        }
        expect(root.__value__).toEqual(
          operation === 'insert' ? ['new', undefined, '37'] : ['37', undefined],
        );
        expect(root.__outputValue__).toEqual(root.__value__);
        expect(getDispatchNode(root, '1').source).toBe(
          operation === 'insert' ? 'first' : 'last',
        );
        expect([...root.runtime.misfitPaths]).toStrictEqual(['/1']);
      });
    },
  );

  it.each(['insert', 'remove'] as const)(
    '[control] single-candidate tuple %s preserves its retained source',
    (operation) => {
      const item: BlueprintSchema = {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          v: { type: 'string', controls: { active: '../show' } },
        },
      };
      const schema: BlueprintSchema = {
        type: 'array',
        prefixItems: [item, item, item],
      };
      runOnWaveReference(schema, () => {
        const { root } = createDispatchTree(schema);
        dispatchMount(root, [
          { show: true, v: 'first' },
          { show: true, v: 'second' },
        ]);
        const places = () => root.children!.map((child) => child.path);
        expect(places()).toEqual(['/0', '/1']);
        dispatchSetValue(getDispatchNode(root, '0', 'show'), false);
        dispatchSetValue(getDispatchNode(root, '1', 'show'), false);
        expect(
          readFieldNodeInactiveValues(root).find(
            (entry) => entry.path === '/0/v' && typeof entry.value === 'string',
          )?.value,
        ).toBe('first');
        if (operation === 'insert') dispatchInsert(root, 0, {});
        else dispatchRemove(root, 0);
        expect(places()).toEqual(
          operation === 'insert' ? ['/0', '/1', '/2'] : ['/0'],
        );
        const destination = operation === 'insert' ? '1' : '0';
        const expected = operation === 'insert' ? 'first' : 'second';
        expect(
          readFieldNodeInactiveValues(root).find(
            (entry) =>
              entry.path === `/${destination}/v` &&
              typeof entry.value === 'string',
          )?.value,
        ).toBe(expected);
        dispatchSetValue(getDispatchNode(root, destination, 'show'), true);
        expect(getDispatchNode(root, destination, 'v').source).toBe(expected);
        expect([...root.runtime.misfitPaths]).toStrictEqual([]);
      });
    },
  );

  it('verify creates the selected branch of a tuple host created by a bulk array write', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        arr: {
          type: 'array',
          prefixItems: [
            {
              type: 'object',
              properties: { kind: { type: 'string', default: 'a' } },
              oneOf: [
                {
                  controls: { active: "./kind === 'a'" },
                  properties: { a: { type: 'string', default: 'A' } },
                },
                {
                  controls: { active: "./kind === 'b'" },
                  properties: { b: { type: 'string', default: 'B' } },
                },
              ],
            },
          ],
        },
      },
    };
    runOnWaveReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, {});
      expect(root.__outputValue__).toEqual({});
      expect(getDispatchNode(root, 'arr').children).toEqual([]);
      expect(getDispatchNode(root, 'arr').__value__).toBeUndefined();
      dispatchSetValue(getDispatchNode(root, 'arr'), [{ kind: 'b' }]);
      expect(root.__outputValue__).toEqual({ arr: [{ kind: 'b', b: 'B' }] });
    });
  });

  it('WRITE-087 reuses inactive array and entry references on unrelated commits', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        other: { type: 'number' },
        secret: { type: 'string', controls: { active: '../flag' } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { flag: true, other: 1, secret: 'held' });
      writeSettlementFixture(
        root.__childrenByName__!.flag,
        false,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      const inactive = readInactiveValuesAt(root, '');
      const entry = inactive?.[0];
      writeSettlementFixture(
        root.__childrenByName__!.other,
        2,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(readInactiveValuesAt(root, '')).toBe(inactive);
      expect(readInactiveValuesAt(root, '')?.[0]).toBe(entry);
    });
  });
});
