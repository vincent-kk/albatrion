import type { InstanceId } from '../../../types/address';
import type { DerivedKey, FieldMemory } from '../../../types/fieldMemory';
import type { SettlementState } from '../../../types/settlementState';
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
 * @param memory - Initial overlays for reset keys before the first Solve
 * @returns Comparison-key edits and a capability to keep the owner after a successful close
 */
export function openCanonicalBindings(
  state: SettlementState,
  memory: StoreOverlay<InstanceId, FieldMemory>,
) {
  const previousOwner = owners.get(state);
  const owner = previousOwner?.owner ?? {};
  owners.delete(state);
  let keyEdits: Map<InstanceId, DerivedKey | undefined> | undefined;
  memory.flush((instance, value) => {
    const before = state.memory.get(instance)?.derivedKey;
    const after = value?.derivedKey;
    if (!sameModelValue(before, after)) (keyEdits ??= new Map()).set(instance, after);
  });
  return {
    owner,
    keyEdits,
    previousMode: previousOwner?.isAutomaticWriteDisabled,
    hasInstalledCheckpoint: previousOwner !== undefined,
    /**
     * Keep the committed owner after discarding the operation journal.
     * @param isAutomaticWriteDisabled - Effective mode of the chosen checkpoint
     */
    keep(isAutomaticWriteDisabled: boolean) {
      owners.set(
        state,
        previousOwner?.isAutomaticWriteDisabled === isAutomaticWriteDisabled
          ? previousOwner
          : { owner, isAutomaticWriteDisabled },
      );
    },
  };
}
