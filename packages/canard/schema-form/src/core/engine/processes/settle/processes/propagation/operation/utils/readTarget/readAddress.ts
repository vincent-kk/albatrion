import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/** Resolve a field in the current layout, including a declared prefix place. */
export function readAddress(form: Form, segments: readonly (string | number)[]): number {
  let at = 0;
  for (const step of segments) {
    if (at < 0) break;
    if (form.kind[at] === ARRAY) {
      at = typeof step === 'number' ? form.items[at]?.[step] ?? -1 : -1;
      if (at >= 0) at = resolveLiveItem(form, at);
    }
    else {
      const child = form.instanceMap[at][form.template[at].childByKey[form.local[at]]?.get(String(step))?.[0] ?? -1] ?? -1;
      const live = child >= 0 ? findLiveTwin(form, child) : -1;
      at = live < 0 ? child : live;
    }
  }
  return at;
}

