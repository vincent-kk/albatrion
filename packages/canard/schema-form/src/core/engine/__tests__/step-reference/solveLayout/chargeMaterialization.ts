import { admitChargeLayer } from '../admitChargeLayer';
import type { Field, Lineage, Result } from '../types';

/** Authored identity and address of a recursive request in a discovery layer. */
export interface MaterializationRequest {
  /** Nearest enclosing occurrence supplying the inherited counts. */
  owner: Field;
  /** Authored identity of the selected condition or formula. */
  declaration: number;
  /** Address of the requested shape and the declaration's location. */
  materialized: { path: string; schemaPath: string };
}

/**
 * Admit all demanded recursive places before expanding this layout.
 * @param requests - Recursive places due in the current discovery layer.
 * @param counts - Reaction counts of this settlement, including detached occurrences.
 * @param lineage - Counts of writes that supplied inputs to this layout.
 * @returns Ancestry of admitted shapes or the exhausted budget.
 */
export function chargeMaterialization<Request extends MaterializationRequest>(
  requests: readonly Request[],
  counts: Map<string, number>,
  lineage: Lineage,
) {
  const admission = admitChargeLayer(requests, counts, lineage);
  if (admission.members) {
    const volume = admission.members.filter(
      ({ origin }) => origin !== undefined,
    );
    const error: NonNullable<Result['error']> = {
      kind: 'materialize',
      members: volume.length
        ? admission.members
        : admission.members.slice(0, 1),
    };
    return { error };
  }
  return { accepted: admission.accepted };
}
