import type { Form } from './playForm';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const when = (active: string, schema: Schema): Schema => ({
  ...schema,
  controls: { active },
});
const link = { $ref: '#/$defs/D' };
const row = { type: 'array', items: link };

/** The setting of `x`, which a field takes from an alternative only while that is the sole declaration of `x`. */
const SETTINGS: Record<string, Schema> = {
  default: { ...number, default: 2 },
  derived: { ...number, controls: { derived: '../y + 1' } },
  flags: {
    ...number,
    default: 3,
    readOnly: true,
    controls: { visible: '../y !== 1' },
  },
};
/**
 * Where the definition says it: itself, in one of its alternatives, or in one further inside. The first one also requires
 * it, which counts only while the alternative that brings the definition is the sole one.
 */
const INSIDE: Record<string, (x: Schema) => Schema> = {
  itself: (x) => ({ properties: { x, y: number }, required: ['x'] }),
  alternative: (x) => ({
    properties: { y: number },
    oneOf: [{ properties: { x } }],
  }),
  deeper: (x) => ({
    properties: {
      y: number,
      q: {
        type: 'object',
        properties: { y: number },
        oneOf: [{ properties: { x } }],
      },
    },
  }),
};
/** How the definition holds itself again. */
const AGAIN: Record<string, readonly [hold: Schema, holds: boolean]> = {
  'not again': [{}, false],
  'in a field': [{ properties: { n: when('../y === 1', { ...link }) } }, true],
  'in rows': [{ properties: { n: row } }, true],
  'in the rows of two alternatives': [
    { anyOf: [{ properties: { n: row } }, { properties: { n: row } }] },
    true,
  ],
};
/** Where the definition is used. */
const PLACES: Record<
  string,
  readonly [use: Schema, hold: (value: object) => unknown]
> = {
  field: [link, (value) => value],
  row: [row, (value) => [value, {}]],
  tuple: [
    { type: 'array', prefixItems: [link], items: link },
    (value) => [value, value],
  ],
};
/** What brings it several times. */
const BRINGS: Record<string, (piece: Schema) => Schema> = {
  'two alternatives': (piece) => ({ oneOf: [piece, piece] }),
  'three alternatives': (piece) => ({ anyOf: [piece, piece, piece] }),
  'two conjunctions': (piece) => ({ allOf: [piece, piece] }),
  'an alternative and a conjunction': (piece) => ({
    oneOf: [piece],
    allOf: [piece],
  }),
  'alternatives in an alternative': (piece) => ({
    oneOf: [{ anyOf: [piece, piece] }],
  }),
  'conjunctions in an alternative': (piece) => ({
    oneOf: [{ allOf: [piece, piece] }],
  }),
  'alternatives under two conditions': (piece) => ({
    allOf: [
      when('./a === 1', { oneOf: [piece] }),
      when('./b === 1', { anyOf: [piece] }),
    ],
  }),
  'an alternative under a condition beside one without': (piece) => ({
    allOf: [when('./a === 1', { oneOf: [piece] })],
    anyOf: [piece],
  }),
  'conjunctions under two conditions': (piece) => ({
    allOf: [when('./a === 1', piece), when('./b === 1', piece)],
  }),
};

/**
 * List forms that bring one definition to an address several times. The model answers no `oneOf` or `anyOf` without a tag.
 * @returns Every setting, place and way to bring and to hold the definition, with inputs that turn the ways on and off.
 */
export function listRepeatedDefinitions(): Form[] {
  const forms: Form[] = [];
  for (const [bring, wrap] of Object.entries(BRINGS))
    for (const [place, [use, hold]] of Object.entries(PLACES))
      for (const [inside, say] of Object.entries(INSIDE))
        for (const [again, [holder, holds]] of Object.entries(AGAIN))
          for (const [setting, x] of Object.entries(SETTINGS)) {
            const own = say(x);
            const piece = { properties: { p: use } };
            const value = (y: number, level = 2): object => ({
              y,
              q: { y },
              ...(holds &&
                level > 0 && {
                  n:
                    again === 'in a field'
                      ? value(y, level - 1)
                      : [value(1, level - 1), {}],
                }),
            });
            forms.push({
              name: [setting, inside, again, place, bring].join(', '),
              schema: {
                type: 'object',
                properties: { a: number, b: number },
                ...wrap(piece),
                $defs: {
                  D: {
                    type: 'object',
                    ...own,
                    ...holder,
                    properties: {
                      ...(own.properties as object),
                      ...(holder.properties as object),
                    },
                  },
                },
              },
              initial: { a: 1, b: 0, p: hold(value(1)) },
              steps: [
                { set: ['b', 1] },
                { merge: { p: hold(value(2)) } },
                { set: ['a', 0] },
                { overwrite: { a: 1, b: 1, p: hold({}) } },
              ],
            } as unknown as Form);
          }
  return forms;
}
