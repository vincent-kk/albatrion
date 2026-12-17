import type { FieldNodeRecord } from '../../../../structures/record';
import { isAutomaticValidation } from '../../../../foundations/utils/validationMode/isAutomaticValidation';
import { scheduleFieldNodeRevealDrop } from './scheduleFieldNodeRevealDrop';

/** Commit a rendered Form policy after React accepts its root and context.
 * @param node - Live root whose policy lifetime survives React disconnection.
 * @param value - Already resolved opaque Form policy; the engine never interprets it.
 * @returns Nothing; changed prior values join the generation-ordered history. */
export const commitFieldNodeRevealPolicy = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
  if (
    root.isDisposed ||
    !isAutomaticValidation(runtime.validationMode)
  )
    return;
  const policy = runtime.revealPolicy;
  if (!policy) {
    runtime.revealPolicy = { value, entries: [] };
    return;
  }
  if (Object.is(policy.value, value)) return;
  const generation = (runtime.revealBaselineGeneration =
    (runtime.revealBaselineGeneration ?? 0) + 1);
  policy.entries.push({ value: policy.value, generation });
  policy.value = value;
  if (!runtime.isValidationPending) runtime.isRevealDropOwed = true;
  scheduleFieldNodeRevealDrop(root);
};
