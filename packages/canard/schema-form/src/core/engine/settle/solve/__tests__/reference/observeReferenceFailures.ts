import { declarations } from '../../../../__tests__/step-reference/declarations';
import type {
  DeclarationFailure,
  Field,
} from '../../../../__tests__/step-reference/types';

type ReferenceFailure = DeclarationFailure & { target?: number };

/**
 * Bind failure reports to authored invocations, retaining every separately read target.
 * @param failures - Latest oracle failures reported by concrete target callback
 * @param before - Layout before reconstruction, including departed folds
 * @param after - Final layout used to recover authored ranks and runtime addresses
 * @returns Reports in reference callback order, with canonical target pointers
 */
export const observeReferenceFailures = (
  failures: readonly ReferenceFailure[],
  before: Field[],
  after: Field[],
) => {
  const fields = new Map(
    [...before, ...after].map((field) => [field.slot.instance, field]),
  );
  const gates = [...declarations(before), ...declarations(after)].filter(
    (rule) => rule.kind === 'gate',
  );
  const observed = new Map<string, [string, string, string | undefined]>();
  for (const failure of failures) {
    const target = gates.find(
      (rule) =>
        rule.order === failure.declaration &&
        (rule.branches[0][0]?.field ?? rule.field).slot.instance ===
          failure.target &&
        rule.rawConditionInputs.size > 0,
    );
    const pointer =
      target && failure.target !== undefined
        ? fields.get(failure.target)?.path
        : undefined;
    const key = JSON.stringify([
      failure.instance,
      failure.schemaPath,
      target ? failure.target : undefined,
    ]);
    observed.delete(key);
    observed.set(key, [failure.path, failure.schemaPath, pointer]);
  }
  return [...observed.values()];
};
