import type { InstanceId } from '../../../types/address';
import type { DerivedKey, FieldMemory } from '../../../types/fieldMemory';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/** Identity and computation mode of a form's installed checkpoint. */
interface InstalledOwner {
  /** Lifetime shared by this checkpoint's reusable relation. */
  readonly owner: object;
  /** Effective option when the completed checkpoint evaluated. */
  readonly isAutomaticWriteDisabled: boolean;
}

/** A mounted form can keep scheduling evidence from its last successful operation. */
const owners = new WeakMap<SettlementState, InstalledOwner>();

/**
 * Open the source journal used to read the working checkpoint.
 * @param state - Mount that owns the previous installed checkpoint
 * @param sources - Caller overlay with writes and tombstones already applied
 * @param memory - Initial overlays for reset keys before the first Solve
 * @returns Working journal and a capability to keep its owner after a successful close
 */
export function openCanonicalBindings(
  state: SettlementState,
  sources: StoreOverlay<string, FieldSource>,
  memory: StoreOverlay<InstanceId, FieldMemory>,
) {
  const previousOwner = owners.get(state);
  const owner = previousOwner?.owner ?? {};
  owners.delete(state);
  const edits = new Map<string, FieldSource | undefined>();
  sources.flushThrough((slot, source) => edits.set(slot, source));
  const keyEdits = new Map<InstanceId, DerivedKey | undefined>();
  memory.flush((instance, value) => {
    const before = state.memory.get(instance)?.derivedKey;
    const after = value?.derivedKey;
    if (!sameModelValue(before, after)) keyEdits.set(instance, after);
  });
  return {
    seed: { owner, edits, keyEdits },
    previousMode: previousOwner?.isAutomaticWriteDisabled,
    hasInstalledCheckpoint: previousOwner !== undefined,
    /**
     * Keep the committed owner after discarding the operation journal.
     * @param isAutomaticWriteDisabled - Effective mode of the chosen checkpoint
     */
    keep(isAutomaticWriteDisabled: boolean) {
      edits.clear();
      keyEdits.clear();
      owners.set(state, { owner, isAutomaticWriteDisabled });
    },
  };
}
