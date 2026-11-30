import type { FieldNodeRecord, Publication } from '../../../../record';
import type { FieldNodeWriteKind } from '../../../../types/value';

/**
 * Capture only the facts observed at the publication boundary.
 * @param target - Public record at the input address.
 * @param kind - Transport attributed to writes in this member.
 * @returns An empty publication workspace and the pre-operation public endpoint.
 */
export function createRecordDelivery<Self extends FieldNodeRecord<Self>>(
  target: Self,
  kind: FieldNodeWriteKind,
): Publication<Self> {
  const root = target.rootNode;
  return {
    root,
    target,
    kind,
    previousOutputValue: root.__outputValue__,
    previousContext: root.runtime.context,
    pathChanges: [],
    changedNodes: new Set(),
    enteredNodes: new Set(),
    exitedNodes: new Set(),
    stateDirtyNodes: new Set(),
    selectedDeclarationIds: new Map(),
    changedSource: new Set(),
    sourceKinds: new Map(),
    shapeDirtyPaths: new Set(),
    loadScopes: new Set(),
    refreshPaths: new Set(),
  };
}
