import { expect, it } from 'vitest';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../../surface';
import { restateTypeConflicts } from '../../../../../__tests__/fixtures/restateTypeConflicts';
import { play } from '../../../../../__tests__/step-reference/play';
import { step } from '../../../../../__tests__/step-reference/step';
import type { Reading } from '../../../../../__tests__/step-reference/types';
import type { AuthoredSchema } from '../../../../../foundations/types/jsonSchema';

/** The supported positions at which an authored declaration can supply a row. */
const positions = ['property', 'item', 'tuple'] as const;

/** A union narrowed by a later number declaration. */
const textOrNumber = { type: ['string', 'number'] } as const;
/** A union with a different set of members. */
const numberOrBoolean = { type: ['number', 'boolean'] } as const;
/** Scalar alternatives and gate fields. */
const number = { type: 'number' } as const;
const string = { type: 'string' } as const;
const boolean = { type: 'boolean' } as const;
/** An object row admits its declared child. */
const object = { type: 'object', properties: { x: number } } as const;
/** This union row has terminal strategy. */
const objectOrString = { type: ['object', 'string'] } as const;

/** One authored history and its expected node type at each observed boundary. */
interface History {
  readonly base?: AuthoredSchema;
  readonly declarations: readonly [AuthoredSchema, AuthoredSchema?];
  readonly value: unknown;
  readonly kinds: readonly Reading['nodeType'][];
  readonly values?: readonly unknown[];
  readonly children?: readonly (readonly string[])[];
}

/**
 * Build an address at the chosen position with independent gates for its alternatives.
 * @param position - Named, repeated, or fixed.
 * @param history - Base and alternative declarations in authored order.
 * @returns Authored form and path of the field under test.
 */
function formAt(
  position: (typeof positions)[number],
  history: History,
): { path: string; schema: AuthoredSchema } {
  const declarations = history.declarations.filter(
    (schema) => schema !== undefined,
  );
  if (position === 'property')
    return {
      path: '/v',
      schema: {
        type: 'object' as const,
        properties: {
          a: boolean,
          b: boolean,
          ...(history.base && { v: history.base }),
        },
        allOf: declarations.map((v, index) => ({
          controls: { active: index === 0 ? './a' : './b' },
          properties: { v },
        })),
      },
    };
  const keyword = position === 'item' ? 'items' : 'prefixItems';
  return {
    path: '/v/0',
    schema: {
      type: 'object' as const,
      properties: {
        a: boolean,
        b: boolean,
        v: {
          type: 'array' as const,
          ...(history.base && {
            [keyword]: position === 'item' ? history.base : [history.base],
          }),
          allOf: declarations.map((item, index) => ({
            controls: { active: index === 0 ? '../a' : '../b' },
            [keyword]: position === 'item' ? item : [item],
          })),
        },
      },
    },
  };
}

/**
 * Compare the engine and reference on load, join, leave and readmission.
 * @param history - Authored declarations and expected boundary readings.
 */
function compareHistory(history: History) {
  for (const position of positions) {
    const { schema, path } = formAt(position, history);
    const hasPair = history.declarations[1] !== undefined;
    const input = {
      a: hasPair,
      b: false,
      v: position === 'property' ? history.value : [history.value],
    };
    const operations = hasPair
      ? [
          { path: '/b', value: true },
          { path: '/a', value: false },
          { path: '/a', value: true },
          { path: '/b', value: false },
        ]
      : [
          { path: '/a', value: true },
          { path: '/a', value: false },
        ];
    const root = buildFieldNodeTree({ jsonSchema: schema });
    let reference = play(schema, input);
    mountFieldNode(root, input);
    let held = root.find(path);
    let instance = reference.readings.get(path)?.instance;
    for (let index = 0; index <= operations.length; index++) {
      const operation = operations[index - 1];
      let conflict: unknown;
      if (operation) {
        reference = step(schema, reference.state, operation);
        try {
          root.find(operation.path)?.setValue(operation.value);
        } catch (error) {
          conflict = error;
        }
      }
      const label = position + '/' + index;
      const readings = restateTypeConflicts(reference.readings);
      const reading = readings.get(path);
      const field = root.find(path);
      if (!field) throw new Error('Expected a live field at ' + label);
      const goesOn = reading?.instance === instance;
      expect(field === held, label).toBe(goesOn);
      held = field;
      instance = reading?.instance;
      expect(reading?.nodeType, label).toBe(history.kinds[index]);
      expect(field?.type, label).toBe(reading?.nodeType);
      const hint = field.jsonSchema;
      if (typeof hint !== 'object')
        throw new Error('Expected an effective schema at ' + label);
      const types = Array.isArray(hint.type) ? [...hint.type] : [hint.type];
      if (hint.nullable && !types.includes('null')) types.push('null');
      expect(types, label).toEqual(reading?.types);
      if (reading?.hasTypeConflict) {
        expect(conflict, label).toBeInstanceOf(SchemaFormError);
        expect(conflict, label).toMatchObject({
          code: FormErrorCode.SharedNodeConflict,
          details: { path, schemaPath: reading.typeConflictSchemaPath },
        });
      } else expect(conflict, label).toBeUndefined();
      const children = [...readings]
        .filter(
          ([child, value]) =>
            value.isLive && child.slice(0, child.lastIndexOf('/')) === path,
        )
        .map(([child]) => child.slice(path.length + 1));
      expect(children, label).toEqual(history.children?.[index] ?? []);
      expect(field?.children?.map(({ name }) => name) ?? [], label).toEqual(
        children,
      );
      if (history.values) {
        expect(field.value, label).toEqual(history.values[index]);
        // In the reference a node of another type begins without a source.
        if (goesOn) expect(reading?.value, label).toEqual(history.values[index]);
      }
    }
  }
}

it('keeps a base union while a number declaration narrows it', () => {
  compareHistory({
    base: textOrNumber,
    declarations: [number],
    value: '2',
    kinds: ['union', 'union', 'union'],
    values: ['2', 2, '2'],
  });
});

it('keeps a base number while a broader union joins it', () => {
  compareHistory({
    base: number,
    declarations: [textOrNumber],
    value: 5,
    kinds: ['number', 'number', 'number'],
    values: [5, 5, 5],
  });
});

it('selects the first active row of a union and a number in either order', () => {
  compareHistory({
    declarations: [textOrNumber, number],
    value: 5,
    kinds: ['union', 'union', 'number', 'union', 'union'],
  });
  compareHistory({
    declarations: [number, textOrNumber],
    value: 5,
    kinds: ['number', 'number', 'union', 'number', 'number'],
  });
});

it('selects a union row when two unions intersect to a single type', () => {
  for (const declarations of [
    [textOrNumber, numberOrBoolean],
    [numberOrBoolean, textOrNumber],
  ] as const)
    compareHistory({
      declarations,
      value: 5,
      kinds: ['union', 'union', 'union', 'union', 'union'],
    });
});

it('attributes the conflict between scalars to the later declaration', () => {
  compareHistory({
    declarations: [string, number],
    value: '2',
    kinds: ['string', 'string', 'number', 'string', 'string'],
  });
  compareHistory({
    declarations: [number, string],
    value: 5,
    kinds: ['number', 'number', 'string', 'number', 'number'],
  });
});

it('attributes the conflict between a union and a boolean to the later declaration', () => {
  compareHistory({
    declarations: [textOrNumber, boolean],
    value: '2',
    kinds: ['union', 'union', 'boolean', 'union', 'union'],
  });
  compareHistory({
    declarations: [boolean, textOrNumber],
    value: true,
    kinds: ['boolean', 'boolean', 'union', 'boolean', 'boolean'],
  });
});

it('admits the child only when the first row is a branch', () => {
  compareHistory({
    declarations: [object, objectOrString],
    value: {},
    kinds: ['object', 'object', 'union', 'object', 'object'],
    children: [['x'], ['x'], [], ['x'], ['x']],
  });
  compareHistory({
    declarations: [objectOrString, object],
    value: {},
    kinds: ['union', 'union', 'object', 'union', 'union'],
    children: [[], [], ['x'], [], []],
  });
});

it('uses a base enum as a number declaration until a string applies, which has the node and reads the value', () => {
  compareHistory({
    base: { enum: [3, 5] },
    declarations: [string],
    value: 5,
    kinds: ['number', 'string', 'number'],
    // The answers of the model, which keeps the value of the address whatever node shows it.
    values: [5, '5', 5],
  });
});

it('treats implied properties as an object declaration', () => {
  compareHistory({
    declarations: [{ properties: { x: number } }, objectOrString],
    value: {},
    kinds: ['object', 'object', 'union', 'object', 'object'],
    children: [['x'], ['x'], [], ['x'], ['x']],
  });
});

it.each(positions)(
  'preserves the whole terminal value until its node type changes at the %s position',
  (position) => {
    const value = { x: 3 };
    const { schema, path } = formAt(position, {
      declarations: [objectOrString, object],
      value,
      kinds: [],
    });
    for (const startsInBoth of [false, true]) {
      const isProperty = position === 'property';
      const input = { a: true, b: startsInBoth, v: isProperty ? value : [value] };
      const root = buildFieldNodeTree({ jsonSchema: schema });
      mountFieldNode(root, input);
      let reference = play(schema, input);
      let held = root.find(path);
      let instance = reference.readings.get(path)?.instance;
      const operations = startsInBoth
        ? []
        : [
            { path: '/b', value: true },
            { path: '/a', value: false },
            { path: '/a', value: true },
          ];
      for (let index = 0; index <= operations.length; index++) {
        const operation = operations[index - 1];
        if (operation) {
          root.find(operation.path)?.setValue(operation.value);
          reference = step(schema, reference.state, operation);
        }
        const a = index !== 2;
        const b = startsInBoth || index !== 0;
        const types = b ? ['object'] : ['object', 'string'];
        const expectedValue = index < 2 ? value : a ? undefined : {};
        const expectedOutput = index < 2 ? value : isProperty ? undefined : {};
        const reading = reference.readings.get(path);
        expect(reading).toMatchObject({
          nodeType: a ? 'union' : 'object',
          types,
          value: expectedValue,
          output: expectedOutput,
        });
        expect(reading?.hasTypeConflict).toBeUndefined();
        const field = root.find(path);
        if (!field) throw new Error('Expected the field at ' + path);
        expect(field === held).toBe(index < 2);
        expect(reading?.instance === instance).toBe(index < 2);
        held = field;
        instance = reading?.instance;
        expect(field.type).toBe(reading?.nodeType);
        expect(field.strategy).toBe(a ? 'terminal' : 'branch');
        const hint = field.jsonSchema;
        if (typeof hint !== 'object') throw new Error('Expected a schema hint');
        expect(typeof hint.type === 'string' ? [hint.type] : hint.type).toEqual(
          reading?.types,
        );
        expect(field.children?.map(({ name }) => name) ?? []).toEqual(
          a ? [] : ['x'],
        );
        if (a) expect(root.find(path + '/x')).toBeNull();
        else expect(root.find(path + '/x')?.value).toBeUndefined();
        expect(reference.readings.get(path + '/x')?.isLive ?? false).toBe(!a);
        expect(field.value).toEqual(reading?.value);
        expect(field.outputValue).toEqual(expectedOutput);
        expect(root.outputValue).toEqual(reference.readings.get('')?.output);
      }
    }
  },
);

it('uses the first typed declaration when the base supplies only a title', () => {
  compareHistory({
    base: { title: 'Value' },
    declarations: [string, number],
    value: '2',
    kinds: ['string', 'string', 'number', 'string', 'string'],
  });
  compareHistory({
    base: { title: 'Value' },
    declarations: [number, string],
    value: 5,
    kinds: ['number', 'number', 'string', 'number', 'number'],
  });
});

it('keeps the inferred node type when selected declarations only supply settings', () => {
  compareHistory({
    base: { anyOf: [string, number] },
    declarations: [{ title: 'Selected' }],
    value: '2',
    kinds: ['union', 'union', 'union'],
  });
});
