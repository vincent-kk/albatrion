/** What `position-laws.mjs` and `position-braids.mjs` build their forms from. It prints nothing. */

/** The rules of a position read, by the letter a form's name is made from. */
export const rules = {
  A: 'address',
  S: 'snapshot',
  L: 'layout',
  D: 'declaration',
  M: 'movement',
  O: 'owner',
  E: 'entry',
  T: 'trim',
  W: 'writes',
  F: 'fixed',
};
export const number = { type: 'number' };
export const text = { type: 'string' };
export const object = (properties, rest = {}) => ({
  type: 'object',
  properties,
  ...rest,
});
export const array = (items, rest = {}) => ({
  type: 'array',
  ...(items && { items }),
  ...rest,
});
export const guard = (active, field = number) => ({
  ...field,
  controls: { ...field.controls, active },
});
export const flag = (active, value = 7) =>
  guard(active, { ...number, default: value });
export const derive = (derived) => ({ ...number, controls: { derived } });
export const set = (path, value) => ({ set: [path, value] });
export const form = (properties, initial, steps, rest = {}) => ({
  schema: object(properties, rest),
  initial,
  steps,
});
export const fragment = (active, properties, rest = {}) =>
  guard(active, { properties, ...rest });
export const options = (omitTrailingEmpty, omitEmpty = false) => ({
  options: { omitTrailingEmpty, omitEmpty },
});
