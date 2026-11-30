import { find } from '../../../../navigation';
import type { FieldNodeRecord, Publication } from '../../../../record';

/**
 * Name the records whose misfit lamp this member judges.
 * @param context - Delivery workspace with its changed records and load scopes
 * @param writtenPaths - Addresses actually installed by this member
 * @returns Changed records followed by other written and loaded records
 */
export function collectMisfitCandidates<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  writtenPaths: ReadonlySet<string> | undefined,
): ReadonlySet<Self> {
  const candidates = new Set(context.changedNodes);
  for (const path of writtenPaths ?? []) {
    const node = find(context.root, path);
    if (node) candidates.add(node);
  }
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
