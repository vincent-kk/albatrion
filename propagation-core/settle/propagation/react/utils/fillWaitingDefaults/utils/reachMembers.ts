import {
  ARRAY,
  CONTEXT,
  FLAG,
  GATE,
  OBJECT,
} from '../../../../constants/occurrenceKinds';
import { EMPTY_LIST } from '../../../../constants/empty';
import type { Form } from '../../../../types/form';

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
    if (T.formula[l]) for (const r of T.reads[l]) stack.push(m[r]);
    if (kind !== GATE && kind !== FLAG && kind !== CONTEXT) pushGates(form, stack, o);
  }
  return out ?? EMPTY_LIST;
}

/** Push the liveness gates of an occurrence and of its ancestors (own gates and branch gates) onto the search stack. */
function pushGates(form: Form, stack: number[], o: number): void {
  for (let x = o; x >= 0; x = form.parent[x]) {
    const T = form.tmpl[x];
    const l = form.local[x];
    const m = form.inst[x];
    if (T.ownGate[l] >= 0) stack.push(m[T.ownGate[l]]);
    for (const b of T.branchGates[l] ?? EMPTY_LIST) stack.push(m[b]);
  }
}
