/** Write an expression that throws while the field at a path has no value, so a run shows. */
export const throwWithout = (path: string) =>
  '(' + path + ').toFixed(0) === "1"';

export const number = { type: 'number' };
export const object = (properties: object, more: object = {}) => ({
  type: 'object',
  properties,
  ...more,
});
export const list = (items: object) => ({ type: 'array', items });
/** Write a control, beside those a schema has. */
export const control = (controls: object, schema: object) => {
  const { controls: own }: { controls?: object } = schema;
  return { ...schema, controls: { ...own, ...controls } };
};
export const hidden = (schema: object) =>
  control({ active: '../on === 1' }, schema);

/** A hidden part of a form with a rule that throws while it runs there, and data for it. */
export type HiddenForm = readonly [
  rows: object,
  value: unknown,
  $defs?: Record<string, object>,
];

/**
 * List forms that hide a field with a rule: below an object, in a row, a row of a row, a tuple place and a recursion.
 * @param name - The control that holds the rule.
 * @returns The schema of `rows`, which shows while `on` is 1, and data for it, by where the rule stands.
 */
export function listHiddenForms(name: string): Record<string, HiddenForm> {
  const rule = { [name]: throwWithout('../h') };
  const x = control(rule, number);
  const inRow = object({ h: number, x });
  const D = object({ ...inRow.properties, n: list({ $ref: '#/$defs/D' }) });
  const around = control(
    { active: '../h !== 9' },
    object({
      z: control({ [name]: throwWithout('../../h') }, number),
    }),
  );
  return {
    'a hidden object': [hidden(inRow), { x: 2 }],
    'a row': [hidden(list(inRow)), [{ x: 2 }]],
    'a row of a row': [
      hidden(list(object({ in: list(inRow) }))),
      [{ in: [{ x: 2 }] }],
    ],
    'a row of a list in a hidden object': [
      hidden(object({ in: list(inRow) })),
      { in: [{ x: 2 }] },
    ],
    'a tuple place': [
      hidden({ type: 'array', prefixItems: [inRow], items: false }),
      [{ x: 2 }],
    ],
    'an object of a row': [
      hidden(
        list(object({ h: number, x: control(rule, object({ z: number })) })),
      ),
      [{ x: { z: 1 } }],
    ],
    'behind another condition in a row': [
      hidden(list(object({ h: number, x: around }))),
      [{ x: { z: 1 } }],
    ],
    'a row of a definition that holds itself': [
      hidden(list({ $ref: '#/$defs/D' })),
      [{ x: 2, n: [{ x: 3 }] }],
      { D },
    ],
  };
}
