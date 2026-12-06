import type { CoverageRegister } from '../CoverageRegister';

/**
 * A held register certifies both its inputs and its actual supplied reference.
 * @param prior - Earlier final formula register
 * @param next - Current final register, including a possible retried failure
 * @returns Whether every observed formula input and its supplied value agree.
 */
export function sameCoverageRegister(
  prior: CoverageRegister | undefined,
  next: CoverageRegister | undefined,
): boolean {
  if (
    next?.evaluation?.error ||
    next?.evaluation?.refusedValuePath !== undefined
  )
    return false;
  return (
    prior === next ||
    (!!prior &&
      !!next &&
      prior.key.declaration === next.key.declaration &&
      prior.strategy === next.strategy &&
      prior.isFormula === next.isFormula &&
      prior.isInitialHold === next.isInitialHold &&
      prior.key.inputs.length === next.key.inputs.length &&
      prior.key.inputs.every((input, ordinal) =>
        Object.is(input, next.key.inputs[ordinal]),
      ) &&
      Object.is(prior.value, next.value) &&
      prior.evaluation?.error?.message === next.evaluation?.error?.message &&
      prior.evaluation?.refusedValuePath === next.evaluation?.refusedValuePath)
  );
}
