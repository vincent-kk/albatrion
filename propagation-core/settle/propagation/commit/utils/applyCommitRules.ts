import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { setStored } from '../../utils/cells/setStored';
import { copyValue } from '../../utils/values/copyValue';
import { isRecord } from '../../utils/values/isRecord';

/**
 * Apply the commit rules (MODEL The commit, lines 355-356) over the fields whose liveness flipped: an instance
 * inactive in x0 and at commit that was in L gets its source back from S0 ⊕ w; a departing field takes its own
 * departure setting, else that of its nearest departing ancestor with one.
 * @param form - The mounted form whose operation has settled. Reads `flipped`, `journal` and the liveness records;
 * restores or clears stored sources through `setStored`, advances `baselineOp` and empties `flipped` (not when
 * `form.diagnostic` is set, which leaves both for the next settlement).
 */
export function applyCommitRules(form: Form) {
  // MODEL 345: commit rules apply to a committed solution; the diagnostic readings of a failed first Solve are none,
  // and the flip list and the baseline x0 carry to the next settlement.
  if (form.diagnostic) return;
  const flipped = form.flipped;
  const base = form.baselineOp;
  form.baselineOp = form.operation + 1;
  if (flipped.length === 0) return;
  flipped.sort((a, b) => a - b);
  const op = form.operation;
  let first: Map<number, unknown> | null = null;
  for (let i = 0; i < flipped.length; i++) {
    const id = flipped[i];
    if (form.live[id]) continue;
    const at = form.slot[id];
    if (!form.wasLive[id]) {
      if (form.inLAt[id] !== op) continue;
      if (first === null) {
        first = new Map();
        const j = form.journal;
        for (let k = form.installMark; k < j.length; k += 3)
          if (j[k] === form.stored && !first.has(j[k + 1] as number))
            first.set(j[k + 1] as number, j[k + 2]);
      }
      if (first.has(at)) {
        if (form.instrument) form.instrument.restores++;
        setStored(form, at, first.get(at));
      }
      continue;
    }
    // A departure without retention: another node type holds the slot now (MODEL line 84), so no setting applies.
    if (form.holder[at] !== form.tmpl[id].ntype[form.local[id]]) continue;
    let owner = id;
    const path: string[] = [];
    while (
      form.tmpl[owner].unset[form.local[owner]] === undefined &&
      !form.tmpl[owner].hasInactiveValue[form.local[owner]]
    ) {
      const up = form.parent[owner];
      if (
        up < 0 ||
        form.baseFlipAt[up] < base ||
        !form.wasLive[up] ||
        form.live[up]
      ) {
        owner = -1;
        break;
      }
      path.push(
        form.kind[up] === ARRAY
          ? String(form.pos[owner])
          : form.tmpl[owner].key[form.local[owner]],
      );
      owner = up;
    }
    if (owner < 0) continue;
    const T = form.tmpl[owner];
    const l = form.local[owner];
    if (form.manual) continue;
    if (form.instrument && (T.unset[l] === true || T.hasInactiveValue[l]))
      form.instrument.departures++;
    if (T.unset[l] === true) setStored(form, at, undefined);
    else if (T.hasInactiveValue[l]) {
      let part: unknown = T.inactiveValue[l];
      for (let k = path.length - 1; k >= 0; k--)
        part =
          isRecord(part) || Array.isArray(part)
            ? (part as any)[path[k]]
            : undefined;
      setStored(form, at, copyValue(part));
    }
  }
  flipped.length = 0;
}
