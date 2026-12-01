import { expect, it } from 'vitest';

import { buildFieldNodeTree, mountFieldNode } from '../../../../surface';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../blueprint';
import { dispatchMount, dispatchPush, dispatchSetValue } from '../../../write';
import { namedAlternatives } from '../../__tests__/fixtures/namedAlternatives';

/** Compare independent authoring orders against the same single declaration. */
const orders = ['original', 'reversed'] as const;

/** Both K1 routes admit the same numeric input. */
const number = { type: 'number' };
/** The broad route loses its string kind when the numeric route also applies. */
const textOrNumber = { type: ['string', 'number'] };

/** The C1 routes declare two different layouts at one address. */
const object = { type: 'object', properties: { x: number } };
/** A conflict at the address with positions keeps the static array kind. */
const array = { type: 'array', items: number };

/** The N1 static type has no explicit base or structural kind. */
const allKinds = {
  type: ['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'],
};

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
  'K1 publishes the intersected number kind (%s order)',
  (order) => {
    const schema =
      order === 'original'
        ? namedAlternatives(textOrNumber, number)
        : namedAlternatives(number, textOrNumber);
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { a: true, b: true, shared: 3 });
    const expected = declaredKind(number, 3);
    expect(expected).toEqual({
      type: 'number',
      strategy: 'terminal',
      schemaType: 'number',
    });
    expect(kindOf(root.__childrenByName__!.shared)).toEqual(expected);
  },
);

it.each(orders)(
  'C1 publishes the array kind through a conflicting load and push (%s order)',
  (order) => {
    const schema =
      order === 'original'
        ? namedAlternatives(object, array)
        : namedAlternatives(array, object);
    const { root } = createDispatchTree(schema);
    expect(() =>
      dispatchMount(root, { a: true, b: true, shared: { x: 1 } }),
    ).toThrow('Active declarations conflict at /shared');
    const shared = root.__childrenByName__!.shared;
    const expected = declaredKind(array, []);
    expect(expected).toEqual({
      type: 'array',
      strategy: 'branch',
      schemaType: 'array',
    });
    expect.soft(kindOf(shared)).toEqual(expected);
    expect(() => dispatchPush(shared, 2)).toThrow(
      'Active declarations conflict at /shared',
    );
    expect(root.__childrenByName__!.shared).toBe(shared);
    expect(shared.__outputValue__).toEqual([2]);
    expect(kindOf(shared)).toEqual(expected);
  },
);

it.each(orders)(
  'N1 publishes a union for a scalar conflict (%s order)',
  (order) => {
    const boolean = { type: 'boolean' };
    const selected =
      order === 'original' ? [number, boolean] : [boolean, number];
    const { root } = createDispatchTree({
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
    });
    expect(() =>
      dispatchMount(root, { a: true, b: true, off: false, shared: 5 }),
    ).toThrow('Active declarations conflict at /shared');
    const expected = declaredKind(allKinds, 5);
    expect(expected).toEqual({
      type: 'union',
      strategy: 'terminal',
      schemaType: ['object', 'array', 'string', 'number', 'boolean'],
    });
    expect(kindOf(root.__childrenByName__!.shared)).toEqual(expected);
  },
);

it.each(orders)(
  'keeps the handle through a conditional kind switch (%s order)',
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
    expect(root.__childrenByName__!.shared).toBe(shared);
    expect.soft(kindOf(shared)).toEqual(narrowKind);

    dispatchSetValue(narrowFlag, false);
    expect(root.__childrenByName__!.shared).toBe(shared);
    expect(kindOf(shared)).toEqual(broadKind);
  },
);

it('preserves the kind of a typeless single declaration when using its solved schema', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { shared: { const: true } },
  });
  dispatchMount(root, { shared: true });
  const shared = root.__childrenByName__!.shared;
  const original = kindOf(shared);
  expect(original).toEqual({
    type: 'boolean',
    strategy: 'terminal',
    schemaType: 'boolean',
  });
  expect(declaredKind(shared.__schema__.schema, true)).toEqual(original);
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
  'publishes the number kind when neither template is a number (%s order)',
  (order) => {
    const numberOrBoolean = { type: ['number', 'boolean'] };
    const schema =
      order === 'original'
        ? namedAlternatives(textOrNumber, numberOrBoolean)
        : namedAlternatives(numberOrBoolean, textOrNumber);
    const { root } = createDispatchTree(schema);
    dispatchMount(root, { a: true, b: true, shared: 3 });
    expect(kindOf(root.__childrenByName__!.shared)).toEqual(
      declaredKind(number, 3),
    );
  },
);

it.each(orders)(
  'publishes an object branch from an object and a union with properties (%s order)',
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
      declaredKind(object, value),
    );
  },
);
