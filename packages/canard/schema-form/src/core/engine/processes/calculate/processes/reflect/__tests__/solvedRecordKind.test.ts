import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../../surface';
import type { DispatchTestNode } from '../../../../../__tests__/fixtures/createDispatchTree';
import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { copyState } from '../../../../../__tests__/step-reference/copyState';
import { step } from '../../../../../__tests__/step-reference/step';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import {
  dispatchMount,
  dispatchPush,
  dispatchSetValue,
  dispatchUpdate,
} from '../../../../dispatch';
import { namedAlternatives } from '../../../__tests__/fixtures/namedAlternatives';

/** Compare independent authoring orders against the same single declaration. */
const orders = ['original', 'reversed'] as const;

/** Both K1 routes admit the same numeric input. */
const number = { type: 'number' };
/** The broad route loses its string kind when the numeric route also applies. */
const textOrNumber = { type: ['string', 'number'] };

/** The C1 routes declare two different layouts at one address. */
const object = { type: 'object', properties: { x: number } };
/** The array declaration contributes numbered positions. */
const array = { type: 'array', items: number };

/**
 * Read the kind exposed by the record and its behavior.
 * @param node - The live record and row read by consumers
 * @returns The kind, strategy and schema type
 */
const kindOf = (node: DispatchTestNode) => ({
  type: node.behavior.type,
  strategy: node.behavior.strategy,
  schemaType: node.schemaType,
});

/**
 * Read the kind of a named field with only one authored declaration.
 * @param shared - The declaration of the comparison field
 * @param value - Value loaded at that field
 * @returns The kind of the resulting record
 */
const declaredKind = (shared: BlueprintSchema, value: unknown) => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { shared },
  });
  dispatchMount(root, { shared: value });
  return kindOf(root.__childrenByName__!.shared);
};

it.each(orders)(
  'publishes the row of the first selected declaration (%s order)',
  (order) => {
    const schema =
      order === 'original'
        ? namedAlternatives(textOrNumber, number)
        : namedAlternatives(number, textOrNumber);
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { a: true, b: true, shared: 3 });
    const expected = declaredKind(
      order === 'original' ? textOrNumber : number,
      3,
    );
    expect(kindOf(root.__childrenByName__!.shared)).toEqual(expected);
  },
);

it.each(orders)(
  'reports a nested type conflict only when the inferred child comes first (%s order)',
  (order) => {
    const enumRoute = {
      type: ['object', 'string'],
      properties: { x: { enum: ['kept'] } },
    };
    const numberRoute = {
      type: ['object', 'number'],
      properties: { x: number },
    };
    const schema =
      order === 'original'
        ? namedAlternatives(enumRoute, numberRoute)
        : namedAlternatives(numberRoute, enumRoute);
    const { root } = createDispatchTree(schema);
    const expected = declaredKind(
      order === 'original' ? enumRoute.properties.x : number,
      7,
    );

    const error = 'Active declarations conflict at /shared/x';
    const value = { a: true, b: true, shared: { x: 7 } };
    const load = expect(() => dispatchMount(root, value));
    if (order === 'original') load.toThrow(error);
    else load.not.toThrow();
    const shared = root.__childrenByName__!.shared;
    const x = shared.__childrenByName__!.x;
    expect.soft(kindOf(x)).toEqual(expected);

    const write = expect(() => dispatchSetValue(x, 8));
    if (order === 'original') write.toThrow(error);
    else write.not.toThrow();
    expect(kindOf(shared.__childrenByName__!.x)).toEqual(expected);
    const firstValue = order === 'original' ? '8' : 8;
    expect(shared.__childrenByName__!.x.__value__).toBe(firstValue);
    const reference = step(schema, undefined, { kind: 'load', value });
    const updated = step(schema, reference.state, {
      path: '/shared/x',
      value: 8,
    });
    expect(updated.readings.get('/shared/x')).toMatchObject({
      value: firstValue,
      types: [expected.type],
    });
  },
);

it.each(orders)(
  'keeps the first authored row without a value and compares array verb outcomes after a conflicting load (%s order)',
  (order) => {
    const schema =
      order === 'original'
        ? namedAlternatives(object, array)
        : namedAlternatives(array, object);
    const { root } = createDispatchTree(schema);
    const value = { a: true, b: true, shared: { x: 1 } };
    expect(() => dispatchMount(root, value)).toThrow(
      'Active declarations conflict at /shared',
    );
    const shared = root.__childrenByName__!.shared;
    const expected = declaredKind(
      order === 'original' ? object : array,
      order === 'original' ? { x: 1 } : [],
    );
    expect.soft(kindOf(shared)).toEqual(expected);
    const reference = step(schema, undefined, { kind: 'load', value });
    const edit = { kind: 'push', path: '/shared', value: 2 } as const;
    const output = order === 'original' ? { x: 1 } : [2];
    if (order === 'original') {
      const priorEngineOutput = root.__outputValue__;
      const priorReferenceState = copyState(reference.state);
      const refusal = (method: 'push' | 'update') =>
        expect.objectContaining({
          code: FormErrorCode.ArrayMethodOnNonArray,
          details: expect.objectContaining({ path: '/shared', method }),
        });
      expect(() => dispatchPush(shared, 2)).toThrow(refusal('push'));
      expect(() => step(schema, reference.state, edit)).toThrow(
        refusal('push'),
      );
      expect(() => dispatchUpdate(shared, 0, 2)).toThrow(refusal('update'));
      expect(() =>
        step(schema, reference.state, {
          kind: 'updateItem',
          path: '/shared',
          index: 0,
          value: 2,
        }),
      ).toThrow(refusal('update'));
      expect(root.__outputValue__).toBe(priorEngineOutput);
      expect(reference.state).toEqual(priorReferenceState);
      expect(reference.readings.get('/shared')?.output).toEqual(output);
    } else {
      expect(() => dispatchPush(shared, 2)).toThrow(
        'Active declarations conflict at /shared',
      );
      const updated = step(schema, reference.state, edit);
      expect(updated.readings.get('/shared')?.output).toEqual(output);
    }
    expect(root.__childrenByName__!.shared).toBe(shared);
    // The reference reads the first declaration; two types without a common one leave no value.
    expect(shared.__outputValue__).toBeUndefined();
    expect(kindOf(shared)).toEqual(expected);
  },
);

it.each(orders)(
  'N1 publishes the first selected kind for a scalar conflict (%s order)',
  (order) => {
    const boolean = { type: 'boolean' };
    const selected =
      order === 'original' ? [number, boolean] : [boolean, number];
    const schema = {
      type: 'object',
      properties: {
        a: boolean,
        b: boolean,
        off: boolean,
      },
      allOf: [
        {
          controls: { active: './off' },
          properties: { shared: { type: 'string' } },
        },
        ...selected.map((shared, index) => ({
          controls: { active: index === 0 ? './a' : './b' },
          properties: { shared },
        })),
      ],
    };
    const { root } = createDispatchTree(schema);
    const value = { a: true, b: true, off: false, shared: 5 };
    expect(() => dispatchMount(root, value)).toThrow(
      'Active declarations conflict at /shared',
    );
    const published = root.__childrenByName__!.shared.__schema__;
    expect(published.hasTypeConflict).toBe(true);
    expect(published.schema).toMatchObject({
      type: selected[0].type,
    });
    expect(published.schema).not.toHaveProperty('nullable');
    const reference = step(schema, undefined, { kind: 'load', value });
    expect(reference.readings.get('/shared')?.types).toEqual([
      selected[0].type,
    ]);
  },
);

it.each(orders)(
  'keeps a handle only while the first selected node type stays the same (%s order)',
  (order) => {
    const broadFirst = order === 'original';
    const schema = broadFirst
      ? namedAlternatives(textOrNumber, number)
      : namedAlternatives(number, textOrNumber);
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { a: broadFirst, b: !broadFirst, shared: 3 });
    const shared = root.__childrenByName__!.shared;
    const narrowFlag = root.__childrenByName__![broadFirst ? 'b' : 'a'];
    const broadKind = declaredKind(textOrNumber, 3);
    const narrowKind = declaredKind(number, 3);
    expect(kindOf(shared)).toEqual(broadKind);

    dispatchSetValue(narrowFlag, true);
    const overlap = root.__childrenByName__!.shared;
    expect(overlap === shared).toBe(broadFirst);
    expect(kindOf(overlap)).toEqual(broadFirst ? broadKind : narrowKind);
    expect(overlap.source).toBe(broadFirst ? 3 : undefined);

    dispatchSetValue(narrowFlag, false);
    const returned = root.__childrenByName__!.shared;
    expect(returned === shared).toBe(broadFirst);
    expect(returned === overlap).toBe(broadFirst);
    expect(kindOf(returned)).toEqual(broadKind);
    expect(returned.source).toBe(broadFirst ? 3 : undefined);
  },
);

it('infers a terminal boolean kind from a single const declaration', () => {
  expect(declaredKind({ const: true }, true)).toEqual({
    type: 'boolean',
    strategy: 'terminal',
    schemaType: 'boolean',
  });
});

it('infers a terminal string kind from a single string enum declaration', () => {
  expect(declaredKind({ enum: ['open', 'closed'] }, 'open')).toEqual({
    type: 'string',
    strategy: 'terminal',
    schemaType: 'string',
  });
});

it('preserves the strategy of an object declaration with and without a renderer verdict', () => {
  const properties = { label: { type: 'string' } } as const;
  const jsonSchema = { type: 'object', properties } as const;
  const value = { label: 'open' };
  const branch = buildFieldNodeTree({ jsonSchema });
  const terminal = buildFieldNodeTree({ jsonSchema, isTerminal: () => true });

  mountFieldNode(branch, value);
  mountFieldNode(terminal, value);

  const branchKind = {
    type: 'object',
    strategy: 'branch',
    schemaType: 'object',
  };
  expect(branch).toMatchObject(branchKind);
  expect(terminal).toMatchObject({
    ...branchKind,
    strategy: 'terminal',
  });
  expect(terminal.jsonSchema).toEqual(branch.jsonSchema);
});

it.each(orders)(
  'keeps the first terminal union when two unions admit only number (%s order)',
  (order) => {
    const numberOrBoolean = { type: ['number', 'boolean'] };
    const schema =
      order === 'original'
        ? namedAlternatives(textOrNumber, numberOrBoolean)
        : namedAlternatives(numberOrBoolean, textOrNumber);
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { a: true, b: true, shared: 3 });
    const shared = root.__childrenByName__!.shared;
    expect(shared.behavior).toMatchObject({
      type: 'union',
      strategy: 'terminal',
    });
    expect(shared.isNullable).toBe(false);
  },
);

it.each(orders)(
  'keeps the array item handle and row when a second union applies (%s order)',
  (order) => {
    const numberOrBoolean = { type: ['number', 'boolean'] };
    const variants =
      order === 'original'
        ? [textOrNumber, numberOrBoolean]
        : [numberOrBoolean, textOrNumber];
    const boolean = { type: 'boolean' };
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        a: boolean,
        b: boolean,
        list: {
          type: 'array',
          allOf: variants.map((items, index) => ({
            controls: { active: index === 0 ? '../a' : '../b' },
            items,
          })),
        },
      },
    });
    dispatchMount(root, { a: true, b: false, list: [3] });
    const list = root.__childrenByName__!.list;
    const item = list.__childrenByName__!['0'];
    const row = item.behavior;
    expect(row).toMatchObject({ type: 'union', strategy: 'terminal' });

    dispatchSetValue(root.__childrenByName__!.b, true);
    expect(list.__childrenByName__!['0']).toBe(item);
    expect(item.behavior).toBe(row);
    expect(item.__schema__.schema).toMatchObject({ type: ['number'] });
  },
);

it.each(orders)(
  'keeps the first branch row from an object and a union with properties (%s order)',
  (order) => {
    const objectOrString = {
      ...object,
      type: ['object', 'string'],
    };
    const schema =
      order === 'original'
        ? namedAlternatives(objectOrString, object)
        : namedAlternatives(object, objectOrString);
    const { root } = createDispatchTree(schema);
    const value = { x: 3 };
    dispatchMount(root, { a: true, b: true, shared: value });
    expect(kindOf(root.__childrenByName__!.shared)).toEqual(
      declaredKind(order === 'original' ? objectOrString : object, value),
    );
  },
);
