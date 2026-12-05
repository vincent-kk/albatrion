import type {
  DeclarationFailure,
  Field,
} from '../../../../__tests__/step-reference/types';

/**
 * Translate retained target lifetimes into comparable data pointers.
 * @param failures - Latest oracle failures reported by concrete target callback
 * @param before - Layout before reconstruction, including departed folds
 * @param after - Final layout used to recover authored ranks and runtime addresses
 * @returns Reports in reference callback order, with canonical target pointers
 */
export const observeReferenceFailures = (
  failures: readonly DeclarationFailure[],
  before: Field[],
  after: Field[],
) => {
  const fields = new Map(
    [...before, ...after].map((field) => [field.slot.instance, field]),
  );
  return failures.map(({ path, schemaPath, target }) => [
    path,
    schemaPath,
    target === undefined ? undefined : fields.get(target)?.path,
  ]);
};
