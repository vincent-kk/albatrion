import type { BlueprintNode } from '../../../../../blueprint';
import type { FieldPath } from '../../../../types/address';
import type { ProjectionState } from '../../../types/projectionState';
import type { ChildTrace, ChildTraceParent } from './childTraces';
import { isRequiredChild } from './isRequiredChild';

/** What `projectField` read for one field, beyond its own template and the shared Solve input. */
export interface ChildReads {
  /** The field's blueprint occurrence. */
  readonly template: BlueprintNode;
  /** The field's token under its parent, absent at the root. */
  readonly name: FieldPath[number] | undefined;
  /** Authored shape keys compared with the parent's ancestors. */
  readonly shapeKeys: readonly string[];
  /** Slot whose formula cell, array capacity and recursive approval were read. */
  readonly slot: string;
  /** Address checked against the exhausted gate targets. */
  readonly pointer: string;
  /** The field was a transition, so the exhausted gate targets were read. */
  readonly readsExhausted: boolean;
  /** The field was opaque with a non-terminal layout, so whether equations are collected decided its latent branch. */
  readonly readsCollecting: boolean;
  /** Decision keys its selection read, absent when it read none. */
  readonly gateKeys: ReadonlySet<string> | undefined;
}

/**
 * Record the reads of one field's projection from its parent and from the registers, in a fixed order.
 * @param state - The projection state the field was projected in
 * @param parent - The parent the field was projected under, absent at the root
 * @param reads - The read positions of this projection
 * @returns The held values and the readers that take the same reads again
 */
export function traceChildReads(
  state: ProjectionState,
  parent: ChildTraceParent | undefined,
  reads: ChildReads,
): ChildTrace {
  const { template, name, shapeKeys, slot, pointer, readsExhausted, readsCollecting, gateKeys } = reads;
  const readParent = (owner: ChildTraceParent): unknown[] => [
    isRequiredChild(template, name, owner.requiredNames),
    owner.origin,
    owner.composesClosure === true,
    owner.openingLoad,
    owner.sources,
    shapeKeys.some((key) => owner.ancestors.has(key)),
    owner.rank.length,
    ...owner.rank,
  ];
  const readRegisters = (current: ProjectionState): unknown[] => {
    const computed = current.computed.get(slot);
    const registers: unknown[] = [
      computed?.strategy,
      computed?.key.declaration,
      computed?.isFormula,
      computed?.value,
      current.arrayPositions.get(slot),
      current.recursivePositions.has(slot),
    ];
    if (readsExhausted) registers.push(current.exhaustedGateTargets?.has(pointer));
    if (readsCollecting) registers.push(current.isCollectingEquations);
    if (gateKeys) for (const key of gateKeys) registers.push(current.decisions.get(key));
    return registers;
  };
  return {
    parent: parent ? readParent(parent) : [],
    registers: readRegisters(state),
    readParent,
    readRegisters,
  };
}
