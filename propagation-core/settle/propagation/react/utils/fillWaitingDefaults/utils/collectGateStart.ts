import type { Form } from '../../../../types/form';

/**
 * The occurrences a waiting search starts from for a field: the liveness gates of the field and of its ancestors
 * (own gates and branch gates), and, when asked, the active gate of the group whose default it takes. The list is
 * created with its first start, so a field under no gate allocates nothing.
 * @param form - The mounted form; read only.
 * @param q - A field occurrence with a default.
 * @param group - Whether the gate of the field's group default is a start too (true while the field is in P).
 * @returns The start occurrences, in ancestor order, or null when there is none; the caller's search consumes the array.
 */
export function collectGateStart(
  form: Form,
  q: number,
  group: boolean,
): number[] | null {
  let start: number[] | null = null;
  for (let x = q; x >= 0; x = form.parent[x]) {
    const T = form.tmpl[x];
    const l = form.local[x];
    if (T.ownGate[l] >= 0) (start ??= []).push(form.inst[x][T.ownGate[l]]);
    const branches = T.branchGates[l];
    if (branches !== null) for (let i = 0; i < branches.length; i++) (start ??= []).push(form.inst[x][branches[i]]);
  }
  const gd = form.tmpl[q].groupDefault[form.local[q]];
  if (group && gd !== null && gd[0] >= 0) (start ??= []).push(form.inst[q][gd[0]]);
  return start;
}
