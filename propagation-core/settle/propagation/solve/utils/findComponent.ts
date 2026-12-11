import type { Form } from '../../types/form';
import { isRunMember } from './isRunMember';

/**
 * Finds the loop component of an occurrence (MODEL 222): the members of a loop inside one graph, or for a
 * cross-array loop its run members in G before the array, the items' Y in position order, then G after the array.
 * @param form - The mounted form; read only.
 * @param d - An occurrence that is a member of a loop or of a cross-array loop.
 * @returns `at`, the occurrence that identifies the run (the first member, or the array) so a revision runs it once;
 * `ids`, the members evaluated in sweep order; `boxes`, the containers produced between sweeps (empty for a loop
 * inside one graph).
 */
export function findComponent(
  form: Form,
  d: number,
): { at: number; ids: number[]; boxes: number[] } {
  const T = form.tmpl[d];
  const l = form.local[d];
  const m = form.inst[d];
  const x = T.xmember[l];
  if (x === null) {
    const ids = T.loops[T.loopOf[l]].map((y) => m[y]);
    return { at: ids[0], ids, boxes: [] };
  }
  const a = T === x.T ? form.parent[m[0]] : m[x.array];
  const gm = form.inst[a];
  const A = x.array;
  const ids: number[] = [];
  const boxes: number[] = [];
  for (const y of x.G) if (y < A && isRunMember(x.g.kind[y])) ids.push(gm[y]);
  for (const item of form.items[a]!) {
    const im = form.inst[item];
    for (const y of x.Y) (isRunMember(x.T.kind[y]) ? ids : boxes).push(im[y]);
  }
  for (const y of x.G)
    if (!isRunMember(x.g.kind[y])) boxes.push(gm[y]);
    else if (y > A) ids.push(gm[y]);
  return { at: a, ids, boxes };
}
