import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
import { JSONSchemaError } from '@/schema-form/errors';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';

type Part = Readonly<Record<string, unknown>>;
type Group = 'schema' | 'controls' | 'options' | 'presentation';

/** One setting: the group that holds it, its name, a value another declaration gives it, and the field's own schema. */
type Setting = readonly [group: Group, key: string, given: unknown, field?: Part];

const number = { type: 'number' } as const;
const boolean = { type: 'boolean' } as const;
const list = { type: 'array', items: number } as const;
const box = { type: 'object', properties: { a: number, b: number } } as const;

const SETTINGS: readonly Setting[] = [
  ['controls', 'active', '../on === true'],
  ['controls', 'visible', '../on === true'],
  ['controls', 'readOnly', '../on === true'],
  ['controls', 'disabled', '../on === true'],
  ['controls', 'default', 7],
  ['controls', 'derived', '../s + 1'],
  ['controls', 'inject', () => ({ '/out': 3 })],
  ['controls', 'watch', ['../s']],
  ['controls', 'discriminator', 'a', box],
  ['controls', 'fields', [{ targets: ['a'], controls: { default: 4 } }], box],
  ['schema', 'type', 'number', {}],
  ['schema', 'default', 7],
  ['schema', 'const', 7],
  ['schema', 'enum', [1, 7]],
  ['schema', 'readOnly', true],
  ['schema', 'title', 'given'],
  ['schema', 'minimum', 5],
  ['schema', 'nullable', true],
  ['schema', 'required', ['a'], box],
  ['schema', 'properties', { a: { type: 'number', default: 4 } }, { type: 'object' }],
  ['schema', 'items', { type: 'number', default: 4 }, { type: 'array' }],
  ['schema', 'allOf', [{ default: 7 }]],
  ['schema', 'controls', { default: 7 }],
  ['schema', 'options', { trim: true }],
  ['schema', 'presentation', { inputType: 'given' }],
  ['schema', 'x-extra', 'given'],
  ['options', 'terminal', true, box],
  ['options', 'propertyOrder', ['b', 'a'], box],
  ['options', 'omitEmpty', false, box],
  ['options', 'omitTrailingEmpty', true, list],
  ['options', 'virtual', { pair: { fields: ['a', 'b'] } }, box],
  ['options', 'trim', true],
  ['presentation', 'inputType', 'given'],
  ['presentation', 'FieldInput', null],
  ['presentation', 'FieldInputProps', { a: 1 }],
  ['presentation', 'errorMessages', { default: 'given' }],
];

const omit = (part: Part, left: string): Part =>
  Object.fromEntries(Object.entries(part).filter(([key]) => key !== left));

/** Leave out the author's own key that holds a $ref target; what it holds is not read as settings. */
const withoutComponents = (schema: unknown): unknown =>
  typeof schema === 'object' && schema !== null ? omit(schema as Part, 'components') : schema;

const place = (group: Group, setting: Part): Part =>
  group === 'schema' ? setting : { [group]: setting };

/**
 * Where a declaration of the field `f` can be written.
 * @param given - A declaration that gives the setting a value.
 * @param bare - The declaration that authors the setting as `undefined`, or leaves the key out.
 */
type Place = (given: Part, bare: Part) => Part;

const PLACES: Readonly<Record<string, Place>> = {
  'a declaration of its own': (_given, bare) => ({ properties: { f: bare } }),
  'a fragment that always applies': (given, bare) => ({
    properties: { f: given },
    allOf: [{ properties: { f: bare } }],
  }),
  'a fragment with a condition': (given, bare) => ({
    properties: { f: given },
    allOf: [{ controls: { active: './on' }, properties: { f: bare } }],
  }),
  'a then fragment': (given, bare) => ({
    properties: { f: given },
    if: { properties: { on: { const: true } }, required: ['on'] },
    then: { properties: { f: bare } },
  }),
  'the schema beside a $ref': (given, bare) => ({
    $defs: { target: given },
    properties: { f: { ...bare, $ref: '#/$defs/target' } },
  }),
  'the target of a $ref': (_given, bare) => ({
    $defs: { target: bare },
    properties: { f: { $ref: '#/$defs/target' } },
  }),
  'a $ref target outside the schema keywords': (_given, bare) => ({
    components: { schemas: { target: bare } },
    properties: { f: { $ref: '#/components/schemas/target' } },
  }),
  'a $ref target that refers on': (given, bare) => ({
    $defs: { last: given, target: { ...bare, $ref: '#/$defs/last' } },
    properties: { f: { $ref: '#/$defs/target' } },
  }),
  'an array item': (_given, bare) => ({
    properties: { f: { type: 'array', items: bare } },
  }),
};

const wrap = (form: Part): AuthoredSchema => ({
  ...form,
  type: 'object',
  properties: { on: boolean, s: number, ...(form.properties as Part), out: number },
}) as AuthoredSchema;

/** Everything a form shows of a field and of the fields below it. */
const describeNode = (node: FieldNode): unknown => ({
  path: node.path,
  type: node.type,
  strategy: node.strategy,
  value: node.value,
  output: node.outputValue,
  active: node.isActive,
  visible: node.isVisible,
  readOnly: node.isReadOnly,
  disabled: node.isDisabled,
  isRequired: node.isRequired,
  isNullable: node.isNullable,
  jsonSchema: withoutComponents(node.jsonSchema),
  children: node.children?.map((child) => describeNode(child)),
});

/** Open a form and record it after the load and after each write, or record how it was refused. */
const play = (jsonSchema: AuthoredSchema, defaultValue: unknown): unknown => {
  const seen: unknown[] = [];
  // The copy a validator receives decides every error.
  const validator = {
    compile: (copy: unknown) => (seen.push(withoutComponents(copy)), () => null),
    compileGuard: () => () => true,
  };
  try {
    const root = nodeFromJSONSchema({ jsonSchema, defaultValue, validator, validationMode: ValidationMode.OnChange }) as FieldNode;
    seen.push(describeNode(root));
    for (const [path, value] of [['/on', true], ['/s', 5], ['/on', false], ['/s', 8]] as const) {
      const node = root.find(path) as Extract<FieldNode, { type: 'number' }> | null;
      node?.setValue(value as number);
      seen.push(describeNode(root));
    }
  } catch (error) {
    if (!(error instanceof JSONSchemaError)) throw error;
    seen.push([error.code, error.message]);
  }
  return seen;
};
describe('a setting authored as undefined is one that is not authored', () => {
  it.each(Object.entries(PLACES))('in %s', (name, build) => {
    const f = name === 'an array item' ? [undefined] : undefined;
    for (const [group, key, given, field = number] of SETTINGS) {
      const declare = (setting: Part) =>
        wrap(build({ ...field, ...place(group, { [key]: given }) }, { ...omit(field, key), ...place(group, setting) }));
      for (const on of [false, true])
        expect(play(declare({ [key]: undefined }), { on, s: 1, f }), `${group}.${key}`).toStrictEqual(
          play(declare({}), { on, s: 1, f }),
        );
    }
  });

  it('in what the parent sends to the field', () => {
    for (const [group, key, given] of SETTINGS) {
      if (group !== 'controls') continue;
      const declare = (controls: Part) =>
        wrap({
          properties: { f: { ...number, controls: { [key]: given } } },
          controls: { fields: [{ targets: ['f'], controls }] },
        });
      expect(play(declare({ [key]: undefined }), { on: true, s: 1 }), key).toStrictEqual(play(declare({}), { on: true, s: 1 }));
      const receive = (controls: Part) =>
        wrap({
          properties: { f: { ...number, controls } },
          controls: { fields: [{ targets: ['f'], controls: { [key]: given } }] },
        });
      expect(play(receive({ [key]: undefined }), { on: true, s: 1 }), key).toStrictEqual(play(receive({}), { on: true, s: 1 }));
    }
  });

  it('in a virtual group and in an entry of controls.fields', () => {
    const declare = (rest: Part) =>
      wrap({
        properties: { f: { ...number, default: 2 }, g: { ...number, default: 3 } },
        controls: { fields: [{ targets: ['f'], ...rest }] },
        options: { virtual: { pair: { fields: ['f', 'g'], ...rest } } },
      });
    expect(play(declare({ controls: undefined }), {})).toStrictEqual(play(declare({}), {}));
    expect(play(declare({ controls: { default: undefined } }), {})).toStrictEqual(play(declare({ controls: {} }), {}));
  });

  it('for a name without a schema', () => {
    const declare = (f: Part) => wrap({ properties: f, $defs: f, options: { virtual: f } });
    expect(play(declare({ f: undefined }), { f: 1 })).toStrictEqual(play(declare({}), { f: 1 }));
  });
});

describe('the settings of the other declarations stay', () => {
  const open = (given: Part, bare: Part, build: Place): FieldNode =>
    nodeFromJSONSchema({ jsonSchema: wrap(build({ ...number, ...given }, { ...number, ...bare })), defaultValue: { on: true, s: 1 } }) as FieldNode;
  const write = (root: FieldNode, value: number) =>
    (root.find('/s') as Extract<FieldNode, { type: 'number' }>).setValue(value);

  it.each(['a fragment with a condition', 'the schema beside a $ref', 'a $ref target that refers on'])(
    'a formula and a default before %s',
    (name) => {
      const formula = open({ controls: { derived: '../s + 1' } }, { controls: { derived: undefined } }, PLACES[name]);
      expect(formula.outputValue).toEqual({ on: true, s: 1, f: 2 });
      write(formula, 5);
      expect(formula.outputValue).toEqual({ on: true, s: 5, f: 6 });
      expect(open({ default: 7 }, { default: undefined }, PLACES[name]).outputValue).toEqual({ on: true, s: 1, f: 7 });
      expect(open({ controls: { default: 7 } }, { controls: { default: undefined } }, PLACES[name]).outputValue).toEqual({ on: true, s: 1, f: 7 });
    },
  );

  it('an output option', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: wrap(PLACES['a fragment with a condition']({ ...box, options: { omitEmpty: false } }, { options: { omitEmpty: undefined } })),
      defaultValue: { on: false, f: {} },
    }) as FieldNode;
    (root.find('/on') as Extract<FieldNode, { type: 'boolean' }>).setValue(true);
    expect(root.outputValue).toEqual({ on: true, f: {} });
  });

  it('a default beside controls.default', () => {
    expect(open({}, { default: 7, controls: { default: undefined } }, PLACES['a declaration of its own']).outputValue).toEqual({ on: true, s: 1, f: 7 });
  });

  it('a blank formula still takes the place of an earlier one', () => {
    const root = open({ controls: { derived: '../s + 1' } }, { controls: { derived: '' } }, PLACES['a fragment with a condition']);
    write(root, 5);
    expect(root.outputValue).toEqual({ on: true, s: 5 });
  });
});

describe('undefined inside a value is not a setting', () => {
  it('stays in the value a setting holds', () => {
    const given = { a: undefined, b: 1 };
    const root = nodeFromJSONSchema({
      jsonSchema: wrap({ properties: { f: { type: 'object', title: undefined, default: given, 'x-extra': given, presentation: { FieldInputProps: given } } } }),
    }) as FieldNode;
    const schema = root.find('/f')?.jsonSchema as Record<string, unknown> & { presentation: Part };
    expect([schema.default, schema['x-extra'], schema.presentation.FieldInputProps]).toStrictEqual([given, given, given]);
    expect('title' in schema).toBe(false);
  });

  it('clears the target of an injection and leaves the target of a formula', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: wrap({
        properties: {
          f: { ...number, controls: { derived: '../s > 3 ? undefined : ../s' } },
          g: { ...boolean, controls: { inject: (value: unknown) => ({ '/out': value ? undefined : 3 }) } },
        },
      }),
      defaultValue: { s: 1, f: 1, g: false },
    }) as FieldNode;
    (root.find('/s') as Extract<FieldNode, { type: 'number' }>).setValue(3);
    expect(root.outputValue).toMatchObject({ f: 3, out: 3 });
    (root.find('/s') as Extract<FieldNode, { type: 'number' }>).setValue(5);
    (root.find('/g') as Extract<FieldNode, { type: 'boolean' }>).setValue(true);
    expect(root.outputValue).toEqual({ s: 5, f: 3, g: true });
  });
});
