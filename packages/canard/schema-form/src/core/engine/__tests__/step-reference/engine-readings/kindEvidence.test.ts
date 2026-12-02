import { expect, it } from 'vitest';

import { FormErrorCode, isJSONSchemaError } from '@/schema-form/errors';

import { blueprint } from '../../../blueprint';
import { compileSchema } from '../compileSchema';
import type { Schema } from '../types';

/** Evidence forms and whether the declaration supplies its own kind. */
const forms = [
  { form: 'gated oneOf', suppliesKind: false },
  { form: 'gated allOf', suppliesKind: false },
  { form: 'gated anyOf', suppliesKind: false },
  { form: 'ungated oneOf', suppliesKind: true },
  { form: 'explicit field type', suppliesKind: true },
  { form: 'gated parent fragments', suppliesKind: true },
  { form: 'gated structure', suppliesKind: false },
  { form: 'nested gated alternatives', suppliesKind: false },
] as const;

/** Authored positions and diagnostic pointers into their documents. */
const positions = [
  { position: 'root', schemaPath: '#' },
  { position: 'property', schemaPath: '#/properties/f' },
  { position: 'items', schemaPath: '#/properties/list/items' },
  { position: 'prefixItems', schemaPath: '#/properties/list/prefixItems/0' },
] as const;

/** Additional declarations of the same slot in a gated parent fragment. */
const neighbours = ['alone', 'typed', 'untyped'] as const;

it.each(forms)(
  'compares kind evidence from $form',
  ({ form, suppliesKind }) => {
    for (const { position, schemaPath } of positions) {
      for (const neighbour of neighbours) {
        const schema = buildSchema(form, position, neighbour);
        if (schema === undefined) continue;
        const expected =
          suppliesKind || neighbour === 'typed'
            ? { status: 'constructs' }
            : {
                status: 'refuses',
                code: FormErrorCode.UnknownJsonSchema,
                schemaPath,
              };
        const label = `${position}, ${neighbour}`;
        const engine = readConstruction(() => blueprint(schema));
        const reference = readConstruction(() => compileSchema(schema));
        expect.soft(engine, label).toStrictEqual(expected);
        expect.soft(reference, label).toStrictEqual(engine);
      }
    }
  },
);

/**
 * Author the compared slot and any independent contribution from its parent.
 * @param form - Where the compared declaration places its kind evidence.
 * @param position - Which schema keyword introduces the slot.
 * @param neighbour - Optional gated declaration of the same slot.
 * @returns A schema, or undefined for a root without a parent for fragments.
 */
function buildSchema(
  form: (typeof forms)[number]['form'],
  position: (typeof positions)[number]['position'],
  neighbour: (typeof neighbours)[number],
): Schema | undefined {
  if (
    position === 'root' &&
    (form === 'gated parent fragments' || neighbour !== 'alone')
  )
    return undefined;
  const item = position === 'items' || position === 'prefixItems';
  const fieldMode =
    position === 'root' ? './mode' : item ? '../../mode' : '../mode';
  const parentMode = item ? '../mode' : './mode';
  const alternatives = [
    { type: 'string', controls: active(fieldMode, 'text') },
    { type: 'number', controls: active(fieldMode, 'count') },
  ];
  const fields = {
    'gated oneOf': { oneOf: alternatives },
    'gated allOf': { allOf: alternatives },
    'gated anyOf': { anyOf: alternatives },
    'ungated oneOf': { oneOf: [{ type: 'string' }, { type: 'number' }] },
    'explicit field type': { type: ['string', 'number'], oneOf: alternatives },
    'gated parent fragments': undefined,
    'gated structure': {
      oneOf: [
        alternatives[0],
        {
          properties: { value: { type: 'string' } },
          controls: active(fieldMode, 'count'),
        },
      ],
    },
    'nested gated alternatives': {
      oneOf: [{ controls: active(fieldMode, 'text'), oneOf: alternatives }],
    },
  } satisfies Record<typeof form, Schema | undefined>;
  const field = fields[form];
  if (position === 'root') return field;
  const fragments =
    field === undefined
      ? [
          {
            ...slot(position, { type: 'string' }),
            controls: active(parentMode, 'text'),
          },
          {
            ...slot(position, { type: 'number' }),
            controls: active(parentMode, 'count'),
          },
        ]
      : [];
  if (neighbour !== 'alone')
    fragments.push({
      ...slot(
        position,
        neighbour === 'typed' ? { type: 'string' } : { title: 'Overlay' },
      ),
      controls: active(parentMode, 'other'),
    });
  const composition = fragments.length ? { allOf: fragments } : {};
  const mode = { type: 'string' };
  if (item)
    return {
      type: 'object',
      properties: {
        mode,
        list: {
          type: 'array',
          ...composition,
          ...(field === undefined ? {} : slot(position, field)),
        },
      },
    };
  return {
    type: 'object',
    ...composition,
    properties: {
      mode,
      ...(field === undefined ? {} : { f: field }),
    },
  };
}

/**
 * Place an authored child into one slot in the parent.
 * @param position - Keyword identifying its route.
 * @param field - Schema contributed to that route.
 * @returns The fragment body for that route.
 */
function slot(
  position: Exclude<(typeof positions)[number]['position'], 'root'>,
  field: Schema,
): Schema {
  if (position === 'items') return { items: field };
  if (position === 'prefixItems') return { prefixItems: [field] };
  return { properties: { f: field } };
}

/**
 * Bind a mode selector in the declaration's own coordinate system.
 * @param coordinate - Relative pointer to the mode field.
 * @param value - Mode that activates the declaration.
 * @returns A controls fragment ready to attach to the declaration.
 */
function active(coordinate: string, value: string) {
  return { active: `${coordinate} === "${value}"` };
}

/**
 * Observe construction and the original authored location of a schema failure.
 * @param construct - Engine or reference compiler for the same schema.
 * @returns Construction status and any schema diagnostic.
 */
function readConstruction(construct: () => unknown) {
  try {
    construct();
    return { status: 'constructs' };
  } catch (error) {
    if (!isJSONSchemaError(error)) throw error;
    return {
      status: 'refuses',
      code: error.code,
      schemaPath: error.details.schemaPath,
    };
  }
}
