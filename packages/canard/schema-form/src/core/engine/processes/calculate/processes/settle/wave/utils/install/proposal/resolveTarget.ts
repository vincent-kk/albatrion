import type { ReactionPath } from '../../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../../structures/state/types/state';
import { readMember } from '../../../../../../structures/state/utils/values/readMember';
import type { ProposalNode } from '../../../types/proposal';
import { type Declared, findDeclared } from './resolveTarget/findDeclared';
import { readContainerKinds } from './resolveTarget/readContainerKinds';
import { readCoordinate } from './resolveTarget/readCoordinate';
import { readStoredMember } from './resolveTarget/readStoredMember';

/**
 * Resolve the names of a handler's entry at the moment it is written. The declarations are those in effect as the wave
 * starts, and the values that tell a key from a position are the ones the earlier writes of the wave left. Nothing is made
 * on the way, so an entry whose names lead nowhere leaves no trace.
 * @param state - The form as the wave found it; read only.
 * @param root - The proposal of the wave so far; read only.
 * @param names - The names from the root.
 * @returns The typed address, or undefined where a name has no place: below a field that takes neither an object nor a
 *   list, and in a list unless it is a canonical position.
 */
export function resolveTarget(
  state: State,
  root: ProposalNode,
  names: readonly string[],
): ReactionPath | undefined {
  const path: (string | number)[] = [];
  let declared: Declared = root.id;
  let node: ProposalNode | undefined = root;
  let value = readProposed(state, root);
  // What a wave gives or makes, and what no field holds, has in itself whatever lies below it.
  let isWhole = root.edit.form !== 'stands';
  for (const name of names) {
    const kinds = readContainerKinds(state, declared);
    const step = readCoordinate(kinds, value, name);
    if (step === undefined) return undefined;
    path.push(step);
    const holder: Declared = declared;
    declared = findDeclared(state, holder, step);
    // A whole value has in itself what the writes before it left below the address.
    node = node?.edit.form === 'whole' ? undefined : node?.edits.get(name);
    if (node) {
      value = readProposed(state, node);
      isWhole = node.edit.form !== 'stands';
      continue;
    }
    value =
      isWhole || typeof holder !== 'number'
        ? readMember(value, step)
        : readStoredMember(state, holder, step, declared);
    isWhole ||= typeof declared !== 'number';
  }
  return path;
}

/** Read what the wave has at a node so far, as far as it tells an object from a list. */
function readProposed(state: State, { id, edit }: ProposalNode): unknown {
  if (edit.form === 'whole') return edit.value;
  return edit.form === 'made' ? edit.container : state.stored[state.slot[id]];
}
