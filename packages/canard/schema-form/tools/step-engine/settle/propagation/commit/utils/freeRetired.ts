import type { Form } from '../../types/form';

/**
 * Free the instance ranges the committing operation retired (MODEL 351: the commit retires every old descendant), so
 * later instances of the same template reuse them.
 * @param form - The mounted form at commit. Appends each `retiredNow` range to `freeRanges` under its template and
 * empties `retiredNow`.
 */
export function freeRetired(form: Form) {
  const retired = form.retiredNow;
  for (let i = 0; i < retired.length; i++) {
    let free = form.freeRanges.get(retired[i][0]);
    if (free === undefined) form.freeRanges.set(retired[i][0], (free = []));
    free.push(retired[i][1]);
  }
  retired.length = 0;
}
