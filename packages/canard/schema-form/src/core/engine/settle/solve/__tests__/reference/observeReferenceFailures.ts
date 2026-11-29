import { comparePosition } from '../../../../__tests__/step-reference/comparePosition';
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
 * @returns Reports in authored occurrence order, with canonical target pointers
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
  const shared = new Map<
    string,
    { failure: ReferenceFailure; target?: Field }
  >();
  const scoped: { failure: ReferenceFailure; target?: Field }[] = [];
  for (const failure of failures) {
    const target = gates.find(
      (rule) =>
        rule.order === failure.declaration &&
        (rule.branches[0][0]?.field ?? rule.field).slot.instance ===
          failure.target &&
        rule.rawConditionInputs.size > 0,
    );
    if (target && failure.target !== undefined) {
      scoped.push({ failure, target: fields.get(failure.target) });
      continue;
    }
    const key = JSON.stringify([failure.instance, failure.schemaPath]);
    shared.set(key, { failure });
  }
  return [...shared.values(), ...scoped]
    .sort(
      (left, right) =>
        left.failure.declaration - right.failure.declaration ||
        comparePosition(
          fields.get(left.failure.instance)?.position ?? [],
          fields.get(right.failure.instance)?.position ?? [],
        ) ||
        Number(left.target !== undefined) - Number(right.target !== undefined),
    )
    .map(({ failure, target }) => [
      failure.path,
      failure.schemaPath,
      target?.path,
    ]);
};
