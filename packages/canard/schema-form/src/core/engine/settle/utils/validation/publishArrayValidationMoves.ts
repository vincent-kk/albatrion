import {
  isDescendantPath,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { queueValidationIssueMoves } from './queueValidationIssueMoves';
import { rekeyValidationIssuePaths } from './rekeyValidationIssuePaths';

/**
 * Move held validator issues after physical array records have been reconciled.
 * @param context - Paths of moved and removed records at the publication boundary
 */
export function publishArrayValidationMoves<Self extends FieldNodeRecord<Self>>(
  context: SettlementContext<Self>,
): void {
  const { root, target } = context;
  if (!root.runtime.routedValidationErrors?.length) return;
  const changes = new Map<string, string | undefined>(
    context.pathChanges.map(({ previous, current }) => [previous, current]),
  );
  for (const node of context.exitedNodes)
    if (isDescendantPath(node.path, target.path))
      changes.set(node.path, undefined);
  if (!changes.size) return;
  const moved = rekeyValidationIssuePaths(root.runtime, (path) => {
    let owner = path;
    while (owner !== target.path && isDescendantPath(owner, target.path)) {
      if (changes.has(owner)) {
        const current = changes.get(owner);
        return current === undefined
          ? undefined
          : current + path.slice(owner.length);
      }
      owner = resolvePointer(owner, '..');
    }
    return path;
  });
  if (moved) queueValidationIssueMoves(root, moved);
}
