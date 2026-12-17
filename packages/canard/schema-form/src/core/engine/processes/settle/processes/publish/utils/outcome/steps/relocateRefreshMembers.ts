import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { refreshMembers } from '../../delivery/refreshMembers';
import { relocateRefreshWrites } from '../utils/relocateRefreshWrites';

/**
 * Step P3 of the table for `relocations`, on the refresh members: inside a batch, the members
 * staged by earlier operations wrote addresses of the previous layout, so their written pointers move with the
 * relocated lifetimes. Runs before this outcome stages its own member, whose touches are already current.
 * @param scope - The outcome's publication scope.
 */
export function relocateRefreshMembers<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { relocations } = scope.outcome;
  const runtime = scope.target.rootNode.runtime;
  if (!relocations.length || !runtime.batchDepth) return;
  const moves = new Map<string, string>();
  for (const { ref, previousSegments } of relocations)
    moves.set(joinPointer(previousSegments.map(String)), joinPointer(scope.engine.read(ref)!.segments.map(String)));
  for (const key of [runtime, runtime.pendingPublication]) {
    const members = key && refreshMembers.get(key);
    if (members) for (let index = 0; index < members.length; index++) {
      const member = members[index];
      members[index] = { ...member, callerWrites: relocateRefreshWrites(member.callerWrites, moves), foreignWrites: relocateRefreshWrites(member.foreignWrites, moves) };
    }
  }
}
