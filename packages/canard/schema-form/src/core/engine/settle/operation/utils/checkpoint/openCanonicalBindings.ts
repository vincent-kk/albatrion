import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/** A mounted form can keep scheduling evidence from its last successful operation. */
const owners = new WeakMap<SettlementState, object>();

/**
 * Open the source journal used to read the working checkpoint.
 * @param state - Mount that owns the previous installed checkpoint
 * @param sources - Caller overlay with writes and tombstones already applied
 * @returns Working journal and a capability to keep its owner after a successful close
 */
export function openCanonicalBindings(
  state: SettlementState,
  sources: StoreOverlay<string, FieldSource>,
) {
  const previousOwner = owners.get(state);
  const owner = previousOwner ?? {};
  owners.delete(state);
  const edits = new Map<string, FieldSource | undefined>();
  sources.flushThrough((slot, source) => edits.set(slot, source));
  return {
    seed: { owner, edits },
    hasInstalledCheckpoint: previousOwner !== undefined,
    /** Keep the reconciled current owner after discarding the operation journal. */
    keep() {
      edits.clear();
      owners.set(state, owner);
    },
  };
}
