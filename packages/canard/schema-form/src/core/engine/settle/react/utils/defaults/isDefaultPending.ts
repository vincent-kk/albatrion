import type { FieldPath, InstanceId } from '../../../types/address';
import type { SolvedBaseline } from '../../../types/solvedState';
import type { LoadProtection } from '../../../types/sourceState';

/** Address of a prospective default, even if its live identity is unallocated. */
interface PendingLocation {
  /** Binding's typed data address. */
  readonly path: FieldPath;
  /** Store slot checked for marks. */
  readonly slot: string;
  /** Optional physical array position, independent of the selected fold. */
  readonly itemPosition?: string;
  /** Lifetime if allocated. */
  readonly instance?: InstanceId;
}

/**
 * Check whether a fillable place may still receive its birth default.
 * @param location - Slot and typed path of a live or latent place.
 * @param baseline - Last commit of the operation.
 * @param defaultMarks - Slots already filled in the operation.
 * @param installedPositions - Array positions installed at operation entry.
 * @param load - Initialization scope, if any.
 * @returns Whether this slot is still pending.
 */
export function isDefaultPending(
  { path, slot, itemPosition, instance }: PendingLocation,
  baseline: SolvedBaseline,
  defaultMarks: ReadonlySet<string>,
  installedPositions: ReadonlySet<string>,
  load: LoadProtection | undefined,
): boolean {
  if (defaultMarks.has(slot)) return false;
  const isLoading = load?.scopes.some(
    (scope) =>
      scope.length <= path.length &&
      scope.every((token, index) => token === path[index]),
  );
  if (isLoading) return true;
  return (
    !installedPositions.has(itemPosition ?? slot) &&
    (instance === undefined || !baseline.fields.has(instance))
  );
}
