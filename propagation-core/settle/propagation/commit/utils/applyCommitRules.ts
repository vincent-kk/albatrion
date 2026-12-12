import type { Form } from '../../types/form';
import { setStored } from '../../utils/cells/setStored';
import { applyDeparture } from './applyCommitRules/applyDeparture';
import { findDepartureOwner } from './applyCommitRules/findDepartureOwner';
import { readInstalledSources } from './applyCommitRules/readInstalledSources';

/**
 * Apply the commit rules (MODEL The commit, lines 355-356) over the fields whose liveness flipped: an instance
 * inactive in x0 and at commit that was in L gets its source back from S0 ⊕ w; a departing field takes its own
 * departure setting, else that of its nearest departing ancestor with one.
 * @param form - The mounted form whose operation has settled. Reads `flipped`, the journal and the liveness records;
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
      if (first === null) first = readInstalledSources(form);
      if (first.has(at)) {
        if (form.instrument) form.instrument.restores++;
        setStored(form, at, first.get(at));
      }
      continue;
    }
    // A departure without retention: another node type holds the slot now (MODEL line 84), so no setting applies.
    if (form.holder[at] !== form.tmpl[id].ntype[form.local[id]]) continue;
    const path: string[] = [];
    const owner = findDepartureOwner(form, id, base, path);
    if (owner < 0 || form.manual) continue;
    applyDeparture(form, at, owner, path);
  }
  flipped.length = 0;
}
