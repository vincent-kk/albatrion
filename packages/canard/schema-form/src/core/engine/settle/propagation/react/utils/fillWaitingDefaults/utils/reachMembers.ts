import { pushGates } from './reachMembers/pushGates';
import {
  ARRAY,
  CELL,
  LEAF,
  SELECTION,
  OBJECT,
  VIRTUAL,
} from '../../../../constants/occurrenceKinds';
import { EMPTY_LIST } from '../../../../constants/empty';
import { readSelection } from '../../../../utils/selections/readSelection';
import type { Form } from '../../../../types/form';

/** Address-bearing occurrences can reach liveness gates through their parents. */
const WAITING_ANCESTOR_KINDS = new Set([ARRAY, OBJECT, LEAF, VIRTUAL, CELL]);

/**
 * The members of P first met from `start`, without traversing through them: the search follows a container to its
 * descendants, a formula to its reads, and an occurrence to the liveness gates of it and its ancestors.
 * @param form - The mounted form; read only.
 * @param inP - The occurrences of P (the appeared, unmarked fields with a default).
 * @param start - The search's start occurrences, null for none; used as the search stack, so the caller passes a fresh
 *   array. With no start the search meets nothing and allocates nothing.
 * @param self - The field whose waits are searched; it is traversed, not collected.
 * @returns The members of P met, in the order the search meets them; the shared empty list when none is met.
 */
export function reachMembers(
  form: Form,
  inP: Set<number>,
  start: number[] | null,
  self: number,
): readonly number[] {
  if (start === null) return EMPTY_LIST;
  let out: number[] | undefined;
  const seen = new Set<number>();
  const stack = start;
  while (stack.length) {
    const o = stack.pop()!;
    if (seen.has(o)) continue;
    seen.add(o);
    if (o !== self && inP.has(o)) {
      (out ??= []).push(o);
      continue;
    }
    const T = form.tmpl[o];
    const l = form.local[o];
    const m = form.inst[o];
    const kind = form.kind[o];
    if (kind === OBJECT) for (const c of T.children[l]) stack.push(m[c]);
    else if (kind === ARRAY)
      for (const item of form.items[o]!) stack.push(item);
    const reads = kind === SELECTION || !T.selections?.has(l) ? T.reads[l] : readSelection(form, o)?.derived?.reads;
    if (reads && (T.formula[l] || kind === SELECTION)) for (const r of reads) stack.push(m[r]);
    if (WAITING_ANCESTOR_KINDS.has(kind) && (T.hasOuterWaitingGates || T.waitingGates?.has(l))) pushGates(form, stack, o);
  }
  return out ?? EMPTY_LIST;
}
