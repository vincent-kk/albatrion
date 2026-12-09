import type { FieldPath, InstanceId } from '../../../types/address';
import type { SolvedBaseline } from '../../../types/solvedState';
import type { LoadProtection } from '../../../types/sourceState';

/** Address of a prospective default, even if its live identity is unallocated. */
interface PendingLocation {
  /** Binding's typed data address. */
  readonly path: FieldPath;
  /** Lifetime if allocated. */
  readonly instance?: InstanceId;
}

/**
 * Check whether a fillable place may still receive its birth default.
 * @param location - Slot and typed path of a live or latent place.
 * @param baseline - Last commit of the operation.
 * @param defaultMarks - Lifetimes already filled in the operation.
 * @param load - Initialization scope, if any.
 * @returns Whether this slot is still pending.
 */
export function isDefaultPending(
  { path, instance }: PendingLocation,
  baseline: SolvedBaseline,
  defaultMarks: ReadonlySet<InstanceId>,
  load: LoadProtection | undefined,
): boolean {
  if (instance !== undefined && defaultMarks.has(instance)) return false;
  const isLoading = load?.scopes.some(
    (scope) =>
      scope.length <= path.length &&
      scope.every((token, index) => token === path[index]),
  );
  if (isLoading) return true;
  return instance === undefined || !baseline.fields.has(instance);
}
