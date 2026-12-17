import type { Form } from '../../../../structures/state/types/form';

/**
 * Free the instance ranges the committing operation retired (MODEL 351: the commit retires every old descendant), so
 * later instances of the same template reuse them.
 * @param form - The mounted form at commit. Appends each `retiredNow` range to `freeRanges` under its template and
 * empties `retiredNow`.
 */
export function freeRetired(form: Form) {
  const retired = form.retiredNow;
  for (let retiredIndex = 0; retiredIndex < retired.length; retiredIndex++) {
    let free = form.freeRanges.get(retired[retiredIndex][0]);
    if (free === undefined)
      form.freeRanges.set(retired[retiredIndex][0], (free = []));
    free.push(retired[retiredIndex][1]);
  }
  retired.length = 0;
}
