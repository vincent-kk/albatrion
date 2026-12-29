import { isPlainObject } from '@winglet/common-utils/filter';

import type { Form } from './playForm';

const NUMBER = { type: 'number' };
/** A definition whose rows, or whose property, are the definition again. */
const recurring = (field: Record<string, unknown>) => ({
  properties: {
    unrelatedRows: {
      type: 'array',
      items: { $ref: '#/$defs/unrelatedTarget' },
    },
  },
  $defs: {
    unrelatedTarget: {
      type: 'object',
      properties: { v: NUMBER, ...field },
    },
  },
});

/** What is added to the root of a form: fields no input changes, their definitions and their handlers. */
interface UnrelatedDeclaration {
  readonly properties: Readonly<Record<string, unknown>>;
  readonly $defs?: Readonly<Record<string, unknown>>;
  readonly inject?: Form['inject'];
  /** What the fields give themselves at the load. A write of the whole form carries it along, or it would take it away. */
  readonly data?: Readonly<Record<string, unknown>>;
}
const condition = (active: string): UnrelatedDeclaration => ({
  properties: {
    unrelatedKey: NUMBER,
    unrelatedField: { ...NUMBER, controls: { active } },
  },
});

const list = (options?: Record<string, unknown>): UnrelatedDeclaration => ({
  properties: {
    unrelatedRows: {
      type: 'array',
      items: { type: 'object', properties: { v: NUMBER } },
      ...(options && { options }),
    },
  },
});

/** One declaration of each kind that reads and writes nothing of the form it stands beside. */
export const UNRELATED_DECLARATIONS = {
  'a condition that holds': condition('../unrelatedKey !== 1'),
  'a condition that does not hold': condition('../unrelatedKey === 1'),
  'a condition that reads nothing': condition('1 === 1'),
  // Without a row that applies the handler writes nothing.
  'an idle handler': {
    properties: { unrelatedField: NUMBER },
    inject: { '#/properties/unrelatedField': [] },
  },
  // The changes of its fields wake it, wherever they stand below it.
  'an idle handler of an object': {
    properties: {
      unrelatedObject: { type: 'object', properties: { v: NUMBER } },
    },
    inject: { '#/properties/unrelatedObject': [] },
  },
  'a reference': {
    properties: { unrelatedField: { $ref: '#/$defs/unrelatedTarget' } },
    $defs: { unrelatedTarget: NUMBER },
  },
  'rows that recur': recurring({
    kids: { type: 'array', items: { $ref: '#/$defs/unrelatedTarget' } },
  }),
  'a property that recurs': recurring({
    next: { $ref: '#/$defs/unrelatedTarget' },
  }),
  // A group opens only in a form with a handler or a reference, so it brings one.
  'a group': {
    properties: {
      unrelatedObject: {
        type: 'object',
        properties: { a: NUMBER, b: { $ref: '#/$defs/unrelatedTarget' } },
        options: { virtual: { g: { fields: ['a', 'b'] } } },
      },
    },
    $defs: { unrelatedTarget: NUMBER },
  },
  // Neither has a condition or a tag, so nothing chooses between the branches and all of them stand side by side.
  'alternatives nothing chooses': {
    properties: {
      unrelatedObject: {
        type: 'object',
        oneOf: [
          { properties: { a: NUMBER } },
          { properties: { b: NUMBER } },
        ],
      },
      unrelatedOther: {
        type: 'object',
        properties: { a: NUMBER },
        anyOf: [
          { properties: { a: { minimum: 1 } } },
          { required: ['a'], properties: { b: NUMBER } },
        ],
      },
    },
  },
  'a list': list(),
  'a list that leaves its empty end out': list({ omitTrailingEmpty: true }),
  'a formula': {
    properties: {
      unrelatedKey: { ...NUMBER, default: 1 },
      unrelatedField: {
        ...NUMBER,
        controls: { derived: '../unrelatedKey + 1' },
      },
    },
    data: { unrelatedKey: 1, unrelatedField: 2 },
  },
  'a default of an object': {
    properties: {
      unrelatedObject: {
        type: 'object',
        properties: { v: NUMBER },
        default: { v: 1 },
      },
    },
    data: { unrelatedObject: { v: 1 } },
  },
} satisfies Record<string, UnrelatedDeclaration>;

/** The name of one of these declarations. */
export type UnrelatedName = keyof typeof UNRELATED_DECLARATIONS;

/**
 * Add one unrelated declaration at the end of the root of a form.
 * @param form - A form whose root is an object with properties; it is not changed.
 * @param name - The declaration.
 * @returns The form with the declaration; its data and inputs stay, but for the data of the declaration in an overwrite.
 */
export function addUnrelatedDeclaration(form: Form, name: UnrelatedName): Form {
  const added: UnrelatedDeclaration = UNRELATED_DECLARATIONS[name];
  const widen = (schema: Form['schema']): Form['schema'] => ({
    ...schema,
    properties: { ...(schema.properties as object), ...added.properties },
    ...(added.$defs && {
      $defs: { ...(schema.$defs as object), ...added.$defs },
    }),
  });
  return {
    ...form,
    schema: widen(form.schema),
    ...(form.engineSchema && { engineSchema: widen(form.engineSchema) }),
    ...(added.inject && { inject: { ...form.inject, ...added.inject } }),
    ...(added.data && {
      steps: form.steps.map((step) =>
        isPlainObject(step.overwrite)
          ? { overwrite: { ...step.overwrite, ...added.data } }
          : step,
      ),
    }),
  };
}
