import type { InstanceId } from '../../../types/address';
import type { CommitChanges } from '../../../types/commit';
import type { FieldMemory } from '../../../types/fieldMemory';
import type { FormContext, ModelValue } from '../../../types/modelData';
import type { OriginalLayout } from '../../../types/originalLayout';
import type {
  OperationServices,
  SettlementState,
} from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/**
 * Install exactly the selected checkpoint at the mounted semantic boundary.
 * @param state - Root's persistent records and reading versions
 * @param changes - Edits authorized by the commit module
 * @param checkpoint - Working versions chosen before commit ran
 */
export function closeSettlement(
  state: SettlementState,
  changes: CommitChanges,
  checkpoint: {
    readonly sources: StoreOverlay<string, FieldSource>;
    readonly nextInstance: InstanceId;
    readonly context: FormContext;
    readonly loadSnapshot: ModelValue;
    readonly originalLayout?: OriginalLayout;
    readonly services: OperationServices;
  },
): void {
  state.resolvers = checkpoint.services.resolvers;
  state.disableAutomaticWrites = checkpoint.services.disableAutomaticWrites;
  state.unsetOnInactive = checkpoint.services.unsetOnInactive;
  checkpoint.sources.flushThrough((slot, source) => {
    if (source === undefined) state.sources.delete(slot);
    else state.sources.set(slot, source);
  });
  state.nextInstance = checkpoint.nextInstance;
  state.context = checkpoint.context;
  state.loadSnapshot = checkpoint.loadSnapshot;
  state.originalLayout = checkpoint.originalLayout;
  if (changes.kind === 'firstSolveFailed') {
    state.diagnostic = changes.diagnostic;
    return;
  }
  changes.strategySources?.flush((slot, source) => {
    if (source === undefined) state.sources.delete(slot);
    else state.sources.set(slot, source);
  });
  for (const { source } of changes.sources)
    state.sources.set(source.slot, source);
  for (const [instance, reading] of state.baseline.fields)
    if (!changes.baseline.fields.has(instance))
      state.retired.set(instance, reading.path);
  for (const [slot, source] of state.sources) {
    if (
      source.instance !== undefined &&
      !changes.baseline.fields.has(source.instance)
    ) {
      state.retired.set(source.instance, source.path);
      state.sources.set(slot, { ...source, instance: undefined });
    }
  }
  if (changes.memory instanceof StoreOverlay) {
    changes.memory.flushThrough(
      (key: InstanceId, memory: FieldMemory | undefined) => {
        if (memory === undefined) state.memory.delete(key);
        else state.memory.set(key, memory);
      },
    );
  }
  state.baseline = changes.baseline;
  state.diagnostic = undefined;
}
