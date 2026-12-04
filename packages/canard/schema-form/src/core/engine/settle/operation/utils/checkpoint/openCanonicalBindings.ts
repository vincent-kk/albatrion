import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/** Each mounted static root holds only its last completed binding owner. */
const owners = new WeakMap<SettlementState, object>();

/**
 * Open a source journal for static named slots at a mounted root.
 * @param state - Mount with immutable authored routes for the life of the store
 * @param sources - Caller overlay with writes and tombstones already applied
 * @returns Working journal and a capability to keep its owner after a successful close
 */
export function openCanonicalBindings(
  state: SettlementState,
  sources: StoreOverlay<string, FieldSource>,
) {
  if (
    !state.blueprint.capabilities.isBranchless ||
    state.blueprint.root.kind !== 'object'
  )
    return undefined;
  const owner = owners.get(state) ?? {};
  owners.delete(state);
  const edits = new Map<string, FieldSource | undefined>();
  sources.flush((slot, source) => edits.set(slot, source));
  return {
    seed: { owner, edits },
    /** Keep the reconciled current owner after discarding the operation journal. */
    keep() {
      edits.clear();
      owners.set(state, owner);
    },
  };
}
