/** The schemas the joint forms of conditions and handlers are written with. */
export const number = { type: 'number' };
export const object = (properties: object, more?: object) => ({
  type: 'object',
  properties,
  ...more,
});
export const list = (items: object, more?: object) => ({
  type: 'array',
  items,
  ...more,
});
export const active = (condition: string) => ({ controls: { active: condition } });
/** A piece that applies while the condition holds. */
export const piece = (condition: string, properties: object) => ({
  allOf: [{ ...active(condition), properties }],
});
export const hidden = { ...number, ...active('/on === 1') };
/** An object with a field `h` that shows while `on` is 1. */
export const box = object({ h: hidden, a: number });

/** Pieces that make `c` a number until `on` is 1, and then an object. */
export const turning = {
  allOf: [
    { ...active('/on !== 1'), properties: { c: number } },
    { ...active('/on === 1'), properties: { c: object({ q: number }) } },
  ],
};
