import type { FieldNodeRecord, Publication } from '../../../../record';

/**
 * Name the records whose misfit lamp this boundary judges: every changed record and every
 * record a load in this boundary reinstalled, also one whose reading did not change.
 * @param context - Delivery workspace with its changed records and load scopes
 * @returns Changed records in delivery order, then the remaining records under each live load scope
 */
export function collectMisfitCandidates<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): ReadonlySet<Self> {
  const candidates = new Set(context.changedNodes);
  for (const scope of context.loadScopes) {
    if (scope.isDetached) continue;
    const stack: Self[] = [scope];
    for (let node = stack.pop(); node; node = stack.pop()) {
      candidates.add(node);
      if (node.children) for (const child of node.children) stack.push(child);
    }
  }
  return candidates;
}
