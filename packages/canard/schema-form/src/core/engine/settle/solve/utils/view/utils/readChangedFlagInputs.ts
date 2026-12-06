import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../../types/address';
import type { ModelValue } from '../../../../types/modelData';
import type { SolveInput } from '../../../../types/solve';
import type { CheckpointVersion } from '../../projection/candidate/rows/CheckpointRows';
import { markFlagInputChanges } from './readChangedFlagInputs/markFlagInputChanges';

/**
 * Route changed data and trimmed suffixes to the flag dependency index. Each source edit contributes the extent its
 * writer recorded (rule F1), never inferred here. A replace or fill write's provenance contributes its whole target
 * subtree. For a merge write the provenance contributes nothing to the flag change set: its source edits carry the
 * extents.
 * @param input - Current authoritative edit and protection journal
 * @param prior - Selected previous geometry, including removed source addresses
 * @param before - Previous public root
 * @param output - Current public root
 * @param invalidated - Prior live ranks whose reached binding changed
 * @param formulaSlots - Slots with current formula computations
 * @param gateOutputs - Exact projected output targets of changed decisions
 * @param positionChanges - Actual empty-position references recreated by native assembly
 * @returns Exact changed paths, and subtree ranges whose reach changed.
 */
export function readChangedFlagInputs(
  input: SolveInput, prior: CheckpointVersion, before: ModelValue, output: ModelValue,
  invalidated: readonly number[], formulaSlots: Iterable<string>,
  gateOutputs: Iterable<string>, positionChanges?: Iterable<string>,
) {
  const changes = new Map<string, boolean>();
  const scanned = new Set<string>();
  const add = (path: FieldPath | undefined, coversChildren: boolean) => {
    if (path) markFlagInputChanges(before, output, changes, scanned, joinPointer(path.map(String)), coversChildren);
  };
  for (const address of positionChanges ?? [])
    markFlagInputChanges(before, output, changes, scanned, address, false);
  for (const address of gateOutputs)
    markFlagInputChanges(before, output, changes, scanned, address, true);
  const priorPath = (slot: string) => {
    const row = prior.slots.get(slot);
    return row === undefined ? undefined : prior.rows.read(row)?.address.path;
  };
  // Rule F2: each source edit is marked by the extent its writer recorded (rule F1), never inferred here.
  const extents = input.canonicalBindings?.editExtents;
  for (const [slot, source] of input.canonicalBindings?.edits ?? []) {
    const path = source?.path ?? priorPath(slot);
    const extent = extents?.get(slot) ?? 'whole';
    if (extent === 'whole') add(path, true);
    else if (extent !== 'none' && path) for (const entry of extent) add([...path, entry], true);
  }
  for (const { path, mode } of input.provenance) if (mode !== 'merge') add(path, true);
  for (const path of input.invalidatedAncestors) add(path, true);
  for (const slot of formulaSlots) add(input.sources.get(slot)?.path ?? priorPath(slot), true);
  for (const position of invalidated) {
    const instance = prior.order.read(position);
    const row = instance === undefined ? undefined : prior.live.read(instance);
    add(row === undefined ? undefined : prior.rows.read(row)?.address.path, false);
  }
  return Array.from(changes, ([pointer, subtree]) => ({ pointer, subtree }));
}
