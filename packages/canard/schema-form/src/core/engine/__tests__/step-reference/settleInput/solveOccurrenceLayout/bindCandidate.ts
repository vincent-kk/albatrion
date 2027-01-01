import { createLineage } from '../../createLineage';
import { createSlot } from '../../createSlot';
import type { Field, Lineage, Reading, Slot, Value } from '../../types';
import { writeSource } from '../../writeSource';
import type { CandidatePosition } from './candidatePosition';
import { readSuppliedSource } from './readSuppliedSource';

/**
 * Attach the working candidate for the selected node type at this occurrence.
 * @param field - Slot and owner from the current projection.
 * @param reading - Selection computed in the latest pass.
 * @param position - Operation-local ownership of displaced candidate sources.
 * @param supplied - Portions written before this Solve.
 * @param callerSupplied - Payload assigned by the caller before the first Solve.
 * @param allocate - Allocates source and lifetime identities.
 * @param lineage - Ancestry of the effective writes in this step.
 * @returns Whether source or lifetime changed and selection must be evaluated again.
 */
export function bindCandidate(
  field: Field,
  reading: Reading | undefined,
  position: CandidatePosition,
  supplied: WeakMap<Slot, 'whole' | 'descendant'>,
  callerSupplied: WeakMap<Slot, Value>,
  allocate: () => number,
  lineage: Lineage,
): boolean {
  const { slot, template } = field;
  const type = reading?.isLive
    ? reading.nodeType
    : (position.original ?? slot.nodeType);
  if (slot.nodeType === type) return false;
  if (slot.nodeType === undefined && position.displaced.size === 0) {
    if (slot.birthPending) {
      slot.lineage = createLineage([field.parent?.slot.lineage, lineage]);
      delete slot.birthPending;
    }
    slot.nodeType = type;
    return false;
  }

  const next = position.displaced.get(type);
  position.displaced.set(slot.nodeType, { ...slot });
  position.displaced.delete(type);
  const input = supplied.has(slot)
    ? readSuppliedSource(slot, supplied)
    : callerSupplied.get(slot);
  const birth = createLineage([field.parent?.slot.lineage, lineage]);
  const entering = next ?? createSlot(template, allocate, birth);
  if (!next && (supplied.has(slot) || callerSupplied.has(slot)))
    writeSource(
      entering,
      template,
      { path: '', value: input },
      {
        before: new Map(),
        allocate,
        lineage: birth,
      },
    );
  // The value is the address's: a node of another type without children reads what the last one kept.
  else if (isLeafType(slot.nodeType) && isLeafType(type))
    entering.raw = slot.raw;
  supplied.delete(slot);
  Object.assign(slot, {
    // decisions.md: “The length of an array is the array's”.
    itemCount: undefined,
    itemChildren: undefined,
    lastStrategy: undefined,
    isOpaque: undefined,
    pendingChildren: undefined,
    birthPending: undefined,
    ...entering,
    nodeType: type,
  });
  if ('pendingChildren' in slot && slot.pendingChildren === undefined)
    delete slot.pendingChildren;
  return true;
}

/** Tell whether a node of this type holds a value and no children. */
const isLeafType = (type: Slot['nodeType']): boolean =>
  type === 'string' || type === 'number' || type === 'boolean';
