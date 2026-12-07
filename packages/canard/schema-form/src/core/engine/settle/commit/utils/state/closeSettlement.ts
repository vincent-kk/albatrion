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
import { SlotBindings } from '../../../utils/sources/SlotBindings';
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
    /** Record replacements installed after the selected Solve. */
    readonly recordInstalledSource?: (slot: string, source: FieldSource | undefined) => void;
  },
): void {
  state.resolvers = checkpoint.services.resolvers;
  state.disableAutomaticWrites = checkpoint.services.disableAutomaticWrites;
  state.unsetOnInactive = checkpoint.services.unsetOnInactive;
  const slots =
    changes.kind === 'solved' ? changes.baseline.instancesBySlot : undefined;
  const bindings = slots instanceof SlotBindings ? slots : undefined;
  const installed = new Set<string>();
  /** Apply source edits in operation order, keeping only their final binding for attachment. */
  const installSource = (slot: string, source: FieldSource | undefined) => {
    if (state.sources.get(slot) !== source) installed.add(slot);
    if (source === undefined) state.sources.delete(slot);
    else state.sources.set(slot, source);
  };
  checkpoint.sources.flushThrough(installSource);
  checkpoint.sources.releaseExtents();
  state.nextInstance = checkpoint.nextInstance;
  state.context = checkpoint.context;
  state.loadSnapshot = checkpoint.loadSnapshot;
  state.originalLayout = checkpoint.originalLayout;
  if (changes.kind === 'firstSolveFailed') {
    for (const slot of installed) checkpoint.recordInstalledSource?.(slot, state.sources.get(slot));
    state.diagnostic = changes.diagnostic;
    return;
  }
  changes.strategySources?.flush(installSource);
  changes.strategySources?.releaseExtents();
  for (const { source } of changes.sources) installSource(source.slot, source);
  for (const instance of state.baseline.fields.keys()) {
    if (changes.baseline.fields.has(instance)) continue;
    const reading = state.baseline.fields.get(instance);
    if (!reading) continue;
    state.retired.set(instance, reading.path);
    if (reading.slot !== undefined) bindings?.retire(reading.slot, instance);
  }
  for (const [slot, source] of state.sources) {
    if (
      source.instance !== undefined &&
      !changes.baseline.fields.has(source.instance)
    ) {
      state.retired.set(source.instance, source.path);
      installSource(slot, { ...source, instance: undefined });
      bindings?.retire(slot, source.instance);
    }
  }
  for (const slot of installed) {
    const source = state.sources.get(slot);
    if (bindings?.installSource(slot, source) ?? true)
      checkpoint.recordInstalledSource?.(slot, source);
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
