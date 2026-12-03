import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { isArrayNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../types/jsonSchema';
import { SettlementRecord } from '../utils/modelState/SettlementRecord';

/**
 * Unwrap the runtime's opaque settlement record after mounting a source form.
 * @param root - Root created and mounted by the form binding
 * @returns Typed settlement state and its form's blueprint
 */
function readMountedSettlement(
  root: Parameters<typeof readFieldNodeRuntime>[0],
) {
  const { blueprint, settlementState } = readFieldNodeRuntime(root);
  if (!(settlementState instanceof SettlementRecord))
    throw new Error('Expected a mounted settlement record');
  return { blueprint, state: settlementState.state };
}

/**
 * Check the indexed layout independently of value equality.
 * @param actual - Retained array to inspect
 * @param length - Number of occupied indices on the reference build
 * @param frozen - Reference build's freeze status for this array
 */
function expectDenseArray(
  actual: readonly unknown[],
  length: number,
  frozen: boolean,
) {
  expect(actual).toHaveLength(length);
  for (let index = 0; index < length; index++)
    expect(index in actual).toBe(true);
  expect(Object.isFrozen(actual)).toBe(frozen);
}

it('preserves settled paths, ranks and types through selection and array edits', () => {
  const initialList = new Array<number | string>(3);
  initialList[1] = 'two';
  initialList[2] = 3;
  const root = nodeFromJSONSchema<AuthoredSchema>({
    jsonSchema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        number: { type: 'number', nullable: true },
        choice: { type: ['string', 'number'] },
        list: {
          type: 'array',
          prefixItems: [{ type: 'number' }, { type: 'string' }],
          items: { type: 'number' },
        },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: { choice: { type: 'number' } },
        },
      ],
    },
    defaultValue: { flag: false, number: null, choice: '3', list: initialList },
  });
  const flag = root.find('/flag');
  const list = root.find('/list');
  if (!flag || !isArrayNode(list))
    throw new Error('Expected the flag and tuple');
  const read = () => {
    const { baseline, sources } = readMountedSettlement(root).state;
    return [...baseline.fields.values()].map(
      ({ path, rank, types, context, slot }) => {
        expectDenseArray(path, path.length, false);
        expectDenseArray(rank, rank.length, context.dataPath === '');
        expectDenseArray(types, types.length, false);
        const sourcePath =
          slot === undefined ? undefined : sources.get(slot)?.path;
        if (sourcePath) expectDenseArray(sourcePath, path.length, false);
        return [path, rank, types, sourcePath];
      },
    );
  };
  const mounted = [
    [[], [], ['object'], []],
    [['flag'], [0], ['boolean'], ['flag']],
    [['number'], [1], ['number', 'null'], ['number']],
    [['choice'], [2], ['string', 'number'], ['choice']],
    [['list'], [3], ['array'], ['list']],
    [['list', 0], [3, 0], ['number'], ['list', 0]],
    [['list', 1], [3, 1], ['string'], ['list', 1]],
    [['list', 2], [3, 2], ['number'], ['list', 2]],
  ];
  expect(read()).toStrictEqual(mounted);
  const selected = mounted.map((reading, index) =>
    index === 3 ? [['choice'], [2], ['number'], ['choice']] : reading,
  );
  flag.setValue(true);
  expect(read()).toStrictEqual(selected);
  list.insert(0, 8);
  expect(read()).toStrictEqual([
    ...selected,
    [['list', 3], [3, 3], ['number'], ['list', 3]],
  ]);
  list.pop();
  expect(read()).toStrictEqual(selected);
});

it('preserves dense frozen template, entry and fragment declaration arrays', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { scalar: { type: 'number' } },
      properties: { a: { $ref: '#/$defs/scalar', minimum: 2 } },
    },
    defaultValue: { a: 3 },
  });
  const { blueprint, state } = readMountedSettlement(root);
  const reading = [...state.baseline.fields.values()].find(
    ({ context }) => context.dataPath === '/a',
  );
  if (!reading?.entry) throw new Error('Expected a bound reference');
  const template = blueprint.nodes[reading.template];
  const declarations = template.declarations;
  for (const array of [declarations, reading.entry.declarations]) {
    expectDenseArray(array, 2, true);
    expect(array.map(({ id }) => id)).toEqual([1, 2]);
  }

  const fragmentContents = [
    [[1], [], []],
    [[], [2], [2]],
  ];
  for (const [index, { fragmentId }] of declarations.entries()) {
    const { declares, overlays, inheritedOverlays } =
      blueprint.fragments[fragmentId];
    const arrays = [declares, overlays, inheritedOverlays];
    for (const [channel, actual] of arrays.entries()) {
      const expected = fragmentContents[index][channel];
      expectDenseArray(actual, expected.length, true);
      expect(actual).toStrictEqual(expected);
    }
  }
});

it('keeps equal addresses and ranks independent across mounts and siblings', () => {
  const mount = (defaultValue: number[]) =>
    nodeFromJSONSchema({
      jsonSchema: { type: 'array', items: { type: 'number' } },
      defaultValue,
    });
  const first = readMountedSettlement(mount([1, 2])).state;
  const second = readMountedSettlement(mount([3, 4])).state;
  const firstFields = [...first.baseline.fields.values()];
  const secondFields = [...second.baseline.fields.values()];
  const item = firstFields.find(({ context }) => context.dataPath === '/0');
  const sibling = firstFields.find(({ context }) => context.dataPath === '/1');
  const other = secondFields.find(({ context }) => context.dataPath === '/0');
  if (!item || !sibling || !other) throw new Error('Expected mounted items');

  expect(item.path).not.toBe(item.rank);
  for (const key of ['path', 'rank'] as const) {
    expectDenseArray(item[key], 1, false);
    expectDenseArray(sibling[key], 1, false);
    expectDenseArray(other[key], 1, false);
    expect(item[key]).toStrictEqual([0]);
    expect(Reflect.set(item[key], 0, 9)).toBe(true);
    expect(item[key]).toStrictEqual([9]);
    expect(sibling[key]).toStrictEqual([1]);
    expect(other[key]).toStrictEqual([0]);
  }

  const itemPath = [...item.path];
  const siblingPath = [...sibling.path];
  expect(Reflect.set(other.path, 0, 7)).toBe(true);
  expect(item.path).toEqual(itemPath);
  expect(sibling.path).toEqual(siblingPath);
});
