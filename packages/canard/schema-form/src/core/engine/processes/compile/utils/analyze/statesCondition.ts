/**
 * Tell whether an `active` states a condition. A literal `true` states none, so the blueprint has no gate for it, and whoever
 * asks a declaration for its gates gets the answer of the same schema without the literal.
 * @param active - The value of `controls.active`.
 */
export const statesCondition = <Active>(
  active: Active,
): active is Exclude<Active, undefined | true> =>
  active !== undefined && active !== true;
