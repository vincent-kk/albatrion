import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
/** The ways to write one definition at a place. */
const spell = (target: object) => ({
  inline: target,
  'by a reference': { $ref: '#/$defs/target' },
  'by a reference with a title beside it': {
    $ref: '#/$defs/target',
    description: 'beside',
  },
  'by a reference to a reference': { $ref: '#/$defs/again' },
});
/** The places a fragment can declare, each with the value that makes it show and its address. */
const PLACES: readonly [
  declare: (place: object) => object,
  hold: (value: unknown) => object,
  address: string,
][] = [
  [(p) => ({ properties: { p } }), (p) => ({ p }), '/h/p'],
  [
    (items) => ({ properties: { l: { type: 'array', items } } }),
    (row) => ({ l: [row] }),
    '/h/l/0',
  ],
  [
    (item) => ({ properties: { l: { type: 'array', prefixItems: [item] } } }),
    (row) => ({ l: [row] }),
    '/h/l/0',
  ],
];

/** Open a form whose object `h` has the fragments, and give the field at the address. */
function open(
  target: object,
  fragments: object,
  value: object,
  address: string,
): FieldNode {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        k: number,
        h: { type: 'object', properties: { k: number }, ...fragments },
      },
      $defs: { target, again: { $ref: '#/$defs/target' } },
    } as AuthoredSchema,
    defaultValue: { k: 1, h: value } as never,
  }) as FieldNode;
  return root.find(address)!;
}

type Setting = [
  name: string,
  target: object,
  value: unknown,
  read: (field: FieldNode) => unknown,
  /** What the field shows with the setting, and what without it. */
  stated: unknown,
  absent: unknown,
  /** A formula on a row itself is refused, and a row is never left out by default, so these two ask a property alone. */
  isPropertyOnly?: true,
];
const SETTINGS: readonly Setting[] = [
  [
    'default',
    { ...number, default: 5 },
    undefined,
    ({ value }) => value,
    5,
    undefined,
  ],
  [
    'required',
    { type: 'object', properties: { x: number }, required: ['x'] },
    {},
    (field) => field.find('x')!.isRequired,
    true,
    false,
  ],
  [
    'readOnly',
    { ...number, readOnly: true },
    1,
    ({ isReadOnly }) => isReadOnly,
    true,
    false,
  ],
  [
    'controls.disabled',
    { ...number, controls: { disabled: true } },
    1,
    ({ isDisabled }) => isDisabled,
    true,
    false,
  ],
  [
    'controls.visible',
    { ...number, controls: { visible: false } },
    1,
    ({ isVisible }) => isVisible,
    false,
    true,
  ],
  [
    'controls.derived',
    { ...number, controls: { derived: '#/k + 1' } },
    undefined,
    ({ value }) => value,
    2,
    undefined,
    true,
  ],
  [
    'options.omitEmpty',
    {
      type: 'object',
      properties: { t: { type: 'string' } },
      options: { omitEmpty: false },
    },
    {},
    ({ parentNode }) => Object.values(parentNode!.outputValue ?? {}).length,
    1,
    0,
    true,
  ],
  [
    'title',
    { ...number, title: 'T' },
    1,
    ({ jsonSchema }) => (jsonSchema as { title?: string }).title,
    'T',
    undefined,
  ],
  [
    'minimum',
    { ...number, minimum: 3 },
    1,
    ({ jsonSchema }) => (jsonSchema as { minimum?: number }).minimum,
    3,
    undefined,
  ],
  [
    'presentation',
    { ...number, presentation: { inputType: 'T' } },
    1,
    ({ jsonSchema }) =>
      (jsonSchema as { presentation?: { inputType?: string } }).presentation
        ?.inputType,
    'T',
    undefined,
  ],
];

/** The place declared once has the setting under every keyword; declared by two alternatives it has none. */
it.each(SETTINGS)(
  'gives a place the %s of its definition, however the definition is written',
  (_, target, value, read, stated, absent, isPropertyOnly) => {
    for (const [declare, hold, address] of PLACES.slice(
      0,
      isPropertyOnly ? 1 : 3,
    ))
      for (const [spelling, place] of Object.entries(spell(target)))
        for (const keyword of ['allOf', 'oneOf', 'anyOf'])
          for (const count of [1, 2]) {
            const fragments = {
              [keyword]: Array.from({ length: count }, () => declare(place)),
            };
            const field = open(target, fragments, hold(value), address);
            expect(
              read(field),
              `${count} in ${keyword} at ${address}, ${spelling}`,
            ).toEqual(keyword === 'allOf' || count === 1 ? stated : absent);
          }
  },
);

it('counts an alternative and an allOf that bring one definition as two, however it is written', () => {
  const target = { ...number, default: 5, title: 'T' };
  const [[declare, hold, address]] = PLACES;
  for (const [spelling, place] of Object.entries(spell(target))) {
    const beside = declare({ ...number, minimum: 3 });
    const field = open(
      target,
      { allOf: [beside], oneOf: [declare(place)] },
      hold(undefined),
      address,
    );
    expect(field.value, spelling).toBeUndefined();
    expect(field.jsonSchema, spelling).toMatchObject({ minimum: 3 });
    expect(field.jsonSchema, spelling).not.toHaveProperty('title');
  }
});

it('leaves out what an alternative inside the definition states, however the definition is written', () => {
  const target = {
    type: 'object',
    title: 'T',
    properties: { x: number },
    oneOf: [{ required: ['x'], readOnly: true }, { default: { x: 5 } }],
  };
  for (const [declare, hold, address] of PLACES)
    for (const [spelling, place] of Object.entries(spell(target))) {
      const fragments = { oneOf: [declare(place)] };
      const field = open(target, fragments, hold({}), address);
      expect(field.isReadOnly, spelling).toBe(false);
      expect(field.find('x')!.isRequired, spelling).toBe(false);
      expect(field.find('x')!.value, spelling).toBeUndefined();
      expect(field.jsonSchema, spelling).toMatchObject({ title: 'T' });
      expect(field.jsonSchema, spelling).not.toHaveProperty('readOnly');
    }
});
