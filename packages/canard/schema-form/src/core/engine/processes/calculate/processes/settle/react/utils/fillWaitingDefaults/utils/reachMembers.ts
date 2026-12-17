import { pushGates } from './reachMembers/pushGates';
import {
  ARRAY,
  CELL,
  LEAF,
  SELECTION,
  OBJECT,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY_LIST } from '../../../../../../structures/state/constants/empty';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import type { State } from '../../../../../../structures/state/types/state';

/** Address-bearing occurrences can reach liveness gates through their parents. */
const WAITING_ANCESTOR_KINDS = new Set([ARRAY, OBJECT, LEAF, VIRTUAL, CELL]);

/**
 * The members of P first met from `start`, without traversing through them: the search follows a container to its
 * descendants, a formula to its reads, and an occurrence to the liveness gates of it and its ancestors.
 * @param state - The mounted state; read only.
 * @param unfilledFields - The occurrences of P (the appeared, unmarked fields with a default).
 * @param start - The search's start occurrences, null for none; used as the search stack, so the caller passes a fresh
 *   array. With no start the search meets nothing and allocates nothing.
 * @param self - The field whose waits are searched; it is traversed, not collected.
 * @returns The members of P met, in the order the search meets them; the shared empty list when none is met.
 */
export function reachMembers(
  state: State,
  unfilledFields: Set<number>,
  start: number[] | null,
  self: number,
): readonly number[] {
  if (start === null) return EMPTY_LIST;
  let out: number[] | undefined;
  const seen = new Set<number>();
  const stack = start;
  while (stack.length) {
    const stackedOccurrence = stack.pop()!;
    if (seen.has(stackedOccurrence)) continue;
    seen.add(stackedOccurrence);
    if (stackedOccurrence !== self && unfilledFields.has(stackedOccurrence)) {
      (out ??= []).push(stackedOccurrence);
      continue;
    }
    const template = state.template[stackedOccurrence];
    const localIndex = state.local[stackedOccurrence];
    const instanceMap = state.instanceMap[stackedOccurrence];
    const kind = state.kind[stackedOccurrence];
    if (kind === OBJECT) for (const childOccurrence of template.children[localIndex]) stack.push(instanceMap[childOccurrence]);
    else if (kind === ARRAY)
      for (const item of state.items[stackedOccurrence]!) stack.push(item);
    const reads = kind === SELECTION || !template.selections?.has(localIndex) ? template.reads[localIndex] : readSelection(state, stackedOccurrence)?.derived?.reads;
    if (reads && (template.formula[localIndex] || kind === SELECTION)) for (const readOccurrence of reads) stack.push(instanceMap[readOccurrence]);
    if (WAITING_ANCESTOR_KINDS.has(kind) && (template.hasOuterWaitingGates || template.waitingGates?.has(localIndex))) pushGates(state, stack, stackedOccurrence);
  }
  return out ?? EMPTY_LIST;
}
