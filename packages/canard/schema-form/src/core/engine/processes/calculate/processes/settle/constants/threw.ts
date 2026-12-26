/** The result of an evaluation that threw; it is never reused, so the rule runs again in the next operation. */
export const THREW: unique symbol = Symbol('threw');
