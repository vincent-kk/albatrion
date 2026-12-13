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
  /** Whether the last operation supplied a complete comparison baseline. */
  readonly usesSolvedBindings: boolean;
  /** Commit effects that the candidate's last undecided pass has not seen yet. */
  readonly edits: Map<string, FieldSource | undefined>;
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
  const installedEdits = new Map<string, FieldSource | undefined>();
  let restoreSelected: (() => void) | undefined;
  const inverseEdits: (() => void)[] = [];
  memory.flush((instance, value) => {
    const before = state.memory.get(instance)?.derivedKey;
    const after = value?.derivedKey;
    if (!sameModelValue(before, after)) (keyEdits ??= new Map()).set(instance, after);
  });
  return {
    owner,
    keyEdits,
    previousMode: previousOwner?.isAutomaticWriteDisabled,
    hasInstalledCheckpoint: previousOwner?.usesSolvedBindings === true,
    installedEdits: previousOwner?.edits,
    /** Carry source replacements made after Solve into the next operation. */
    recordInstalledSource(slot: string, source: FieldSource | undefined) {
      installedEdits.set(slot, source);
    },
    /**
     * Pin the selectable checkpoint once and hold later inverse index edits.
     * @param restore - Restore the preceding selection and this Solve's inverse edits
     * @param undoIndices - Restore this Solve's changed shared buckets in isolation
     */
    registerProjectionUndo(restore: () => void, undoIndices?: () => void) {
      if (!restoreSelected) restoreSelected = restore;
      else if (undoIndices) inverseEdits.push(undoIndices);
    },
    /** The first complete Solve is the earliest checkpoint eligible for selection. */
    captureFirstProjection() {
      restoreSelected = undefined;
      inverseEdits.length = 0;
    },
    /** Discard projections from reactions after the selected first checkpoint. */
    useFirstProjection() {
      for (let index = inverseEdits.length - 1; index >= 0; index--)
        inverseEdits[index]();
      inverseEdits.length = 0;
      restoreSelected?.();
      restoreSelected = undefined;
    },
    /** Selected source metadata can advance only after a complete Solve. */
    recordDiagnosticSource(slot: string, source: FieldSource | undefined) {
      installedEdits.set(slot, source);
    },
    /**
     * Keep the committed owner after discarding the operation journal.
     * @param isAutomaticWriteDisabled - Effective mode of the chosen checkpoint
     */
    keep(isAutomaticWriteDisabled: boolean, usesSolvedBindings = true, keepsEarlierProjection = false) {
      inverseEdits.length = 0;
      restoreSelected = undefined;
      const edits = keepsEarlierProjection && previousOwner
        ? previousOwner.edits
        : installedEdits;
      if (edits !== installedEdits)
        for (const [slot, source] of installedEdits) edits.set(slot, source);
      owners.set(
        state,
        { owner, isAutomaticWriteDisabled, usesSolvedBindings, edits },
      );
    },
  };
}
