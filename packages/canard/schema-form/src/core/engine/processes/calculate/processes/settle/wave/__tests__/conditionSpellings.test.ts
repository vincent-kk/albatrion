import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput } from './fixtures/replayInputs';

/** Write a fragment that applies while a name of its object equals a value. */
type SpellFragment = (name: string, value: unknown, fragment: object) => object;

const equals = (name: string, value: unknown) => ({
  type: 'object',
  properties: { [name]: { const: value } },
  required: [name],
});
/** One condition in every way a fragment can state it. The last one has a keyword that needs the whole object. */
const SPELLINGS: readonly (readonly [string, SpellFragment])[] = [
  [
    'an active',
    (name, value, fragment) => ({
      controls: { active: `./${name} === ${JSON.stringify(value)}` },
      ...fragment,
    }),
  ],
  [
    'an if',
    (name, value, fragment) => ({ if: equals(name, value), then: fragment }),
  ],
  [
    'an if on the whole object',
    (name, value, fragment) => ({
      if: { ...equals(name, value), minProperties: 1 },
      then: fragment,
    }),
  ],
];

const number = { type: 'number' } as const;
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
const list = (items: object) => ({ type: 'array', items });
const whileOn = (declaration: object) => ({
  controls: { active: '/on === 1' },
  ...declaration,
});

/** Open a form with a validator, which an `if` needs, and apply inputs one by one. */
function open(schema: object, initial: unknown, inputs: readonly Input[] = []) {
  const root = buildFieldNodeTree({
    jsonSchema: schema as AuthoredSchema,
    defaultValue: initial as never,
    validator: createTestValidator(),
  }) as unknown as FieldNode;
  mountFieldNode(root);
  const outputs = [root.outputValue];
  for (const input of inputs) {
    applyInput(root, input);
    outputs.push(root.outputValue);
  }
  return { root, outputs };
}

describe.each(SPELLINGS)('the condition of %s', (_spelling, when) => {
  /** `p` is no field, and `b` has a default that must not replace the value it came with. */
  const row = object(
    { x: number },
    when('p', 5, { properties: { b: { ...number, default: 7 } } }),
  );
  const chosen = { p: 5, x: 5, b: 8 };
  const other = { p: 6, x: 6, b: 8 };

  /** Every output is the answer of the Lean model to the first spelling. */
  it.each<[string, object, unknown, Input[], unknown[]]>([
    [
      'an object that a fragment declares',
      object({ on: number }, whileOn({ properties: { d: row } })),
      { on: 1, d: chosen },
      [],
      [{ on: 1, d: chosen }],
    ],
    [
      'the rows of a list whose items a fragment declares',
      object({
        on: number,
        d: { type: 'array', allOf: [whileOn({ items: row })] },
      }),
      { on: 1, d: [chosen] },
      [],
      [{ on: 1, d: [chosen] }],
    ],
    [
      'the rows of a list that the input shows',
      object({
        on: number,
        d: { ...list(row), controls: { active: '/on === 1' } },
      }),
      { on: 0, d: [other] },
      [{ merge: { on: 1, d: [chosen] } }],
      [{ on: 0 }, { on: 1, d: [chosen] }],
    ],
    [
      'an object that the input shows',
      object({ on: number, d: { ...row, controls: { active: '/on === 1' } } }),
      { on: 0 },
      [{ merge: { d: other } }, { merge: { on: 1, d: chosen } }],
      [{ on: 0 }, { on: 0, d: other }, { on: 1, d: chosen }],
    ],
  ])(
    'reads a key without a field in %s',
    (_place, schema, initial, inputs, outputs) => {
      expect(open(schema, initial, inputs).outputs).toEqual(outputs);
    },
  );

  it('follows a key without a field', () => {
    const { outputs } = open(
      object(
        { on: number },
        when('m', 1, { properties: { z: { ...number, default: 1 } } }),
      ),
      { on: 0, m: 1 },
      [{ merge: { m: 2 } }, { merge: { m: 1, z: 4 } }],
    );
    expect(outputs).toEqual([
      { on: 0, m: 1, z: 1 },
      { on: 0, m: 2 },
      { on: 0, m: 1, z: 4 },
    ]);
  });

  it('applies a fragment whole when it chooses the type of an object with a formula', () => {
    const schema = object({
      on: number,
      d: {
        ...object(
          { k: { ...number, controls: { derived: '/on' } } },
          when('k', 1, {
            type: 'object',
            title: 'Chosen',
            properties: { b: { ...number, default: 7 } },
          }),
        ),
        type: ['object', 'null'],
      },
    });
    const { root } = open(schema, { on: 1, d: {} });
    const read = () => {
      const { jsonSchema } = root.find('/d')!;
      return [
        root.outputValue,
        typeof jsonSchema === 'object' && jsonSchema.title,
      ];
    };
    expect(read()).toEqual([{ on: 1, d: { k: 1, b: 7 } }, 'Chosen']);
    applyInput(root, { merge: { on: 2 } });
    expect(read()).toEqual([{ on: 2, d: { k: 2 } }, undefined]);
  });

  const narrowing = object(
    { p: { type: ['number', 'string'] } },
    when('p', '2', { properties: { p: number } }),
  );
  const EXCEEDED = expect.objectContaining({
    code: FormErrorCode.BudgetExceeded,
  });

  it('never settles when the type it chooses changes the value it reads', () => {
    expect(() => open(narrowing, { p: '2' })).toThrow(EXCEEDED);
    const { root } = open(narrowing, { p: 'x' });
    expect(() => applyInput(root, { set: ['/p', '2'] })).toThrow(EXCEEDED);
    expect(root.outputValue).toEqual({ p: 'x' });
  });
});

it('settles when the condition also holds for the value the chosen type reads', () => {
  const schema = object(
    { p: { type: ['number', 'string'] } },
    {
      if: { properties: { p: { enum: ['2', 2] } }, required: ['p'] },
      then: { properties: { p: number } },
    },
  );
  const { outputs } = open(schema, { p: '2' }, [{ set: ['/p', 'x'] }]);
  expect(outputs).toEqual([{ p: 2 }, { p: 'x' }]);
});
