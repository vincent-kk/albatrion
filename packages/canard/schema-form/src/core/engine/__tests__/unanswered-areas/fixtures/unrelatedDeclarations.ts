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

/** What is added to the root of a form: fields that hold no data, their definitions and their handlers. */
interface UnrelatedDeclaration {
  readonly properties: Readonly<Record<string, unknown>>;
  readonly $defs?: Readonly<Record<string, unknown>>;
  readonly inject?: Form['inject'];
}
const condition = (active: string): UnrelatedDeclaration => ({
  properties: {
    unrelatedKey: NUMBER,
    unrelatedField: { ...NUMBER, controls: { active } },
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
} satisfies Record<string, UnrelatedDeclaration>;

/** The name of one of these declarations. */
export type UnrelatedName = keyof typeof UNRELATED_DECLARATIONS;

/**
 * Add one unrelated declaration at the end of the root of a form.
 * @param form - A form whose root is an object with properties; it is not changed.
 * @param name - The declaration.
 * @returns The form with the declaration; its data and inputs stay.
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
  };
}
