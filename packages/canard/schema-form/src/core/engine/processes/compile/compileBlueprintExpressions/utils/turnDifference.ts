/** The operator of an expression that holds for every value but one. */
const DIFFERS = '!==';

/**
 * Turn the only `!==` of an expression into `===`. Where the result is one equal comparison as a whole, the expression fails for its
 * value and for no other one. An expression that is an equal comparison as it stands can have this operator only inside a text, so
 * the caller asks for that first.
 * @param prepared - The expression with its paths substituted.
 * @returns The turned expression, or undefined where the operator is not there exactly once.
 */
export const turnDifference = (prepared: string): string | undefined => {
  const [before, after, ...more] = prepared.split(DIFFERS);
  return after === undefined || more.length > 0
    ? undefined
    : `${before}===${after}`;
};
