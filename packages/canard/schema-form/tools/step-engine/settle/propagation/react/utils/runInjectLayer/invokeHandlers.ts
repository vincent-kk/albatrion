import type { Form } from '../../../types/form';
import { readPath } from '../../../utils/address/readPath';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { readOutput } from '../../../utils/readings/readOutput';
import { resolveTarget } from '../resolveTarget';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Invokes the handlers of the firing rules of one injectTo layer (MODEL lines 266-283): every handler reads the same x,
 * each firing is counted against the operation's budget, and each return resolves against the firing field into the
 * step's writes in merge order (declaration order, then position in the return). A handler that throws is skipped; an
 * undefined value in a return writes nothing.
 * @param form - The mounted form; journals and writes `firedOp` and `firedCount`.
 * @param firing - The firing fields in merge order.
 * @param targets - Appended: the target occurrence of each write.
 * @param values - Appended: the value of each write, by index of `targets`.
 * @throws "unsupported: ..." via refuseUnsupported when a returned address is missing.
 */
export function invokeHandlers(
  form: Form,
  firing: number[],
  targets: number[],
  values: unknown[],
) {
  for (const id of firing) {
    if (form.firedOp[id] !== form.operation) {
      journalWrite(form, form.firedOp, id, form.firedOp[id]);
      form.firedOp[id] = form.operation;
      form.firedCount[id] = 0;
    }
    journalWrite(form, form.firedCount, id, form.firedCount[id]);
    ++form.firedCount[id];
    let out: unknown;
    try {
      out = form.tmpl[id].inject[form.local[id]]!.handler(readOutput(form, id), {
        dataPath: readPath(form, id),
      });
    } catch {
      if (form.instrument) form.instrument.throws++;
      continue;
    }
    if (out === null || out === undefined) continue;
    const returned: [string, unknown][] = Object.entries(out);
    for (const [address, value] of returned) {
      if (value === undefined) continue;
      const target = resolveTarget(form, id, address);
      if (target < 0)
        refuseUnsupported(`injectTo target missing from ${readPath(form, id)}`);
      targets.push(target);
      values.push(value);
    }
  }
}
