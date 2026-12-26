import {
  ARRAY,
  LEAF,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { isHiddenField } from '../../../../../structures/state/utils/readings/isHiddenField';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { readUnownedValue } from '../../../../../structures/state/utils/readings/readUnownedValue';
import { showsOwnRow } from '../../../../../structures/state/utils/readings/showsOwnRow';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Read what a form shows at an address on its own: the value its field reads, or what stands there without a field. The
 * output settings play no part, and what a hidden field keeps is not shown. A row that waits for its layout step shows
 * what its list holds there, although no condition reads below it yet.
 * @param form - The form, before the layout that is being applied.
 * @param id - An occurrence at the address.
 * @returns The value, or undefined when nothing shows.
 */
export function readShownValue(form: FormReading, id: number): unknown {
  const live = findLiveTwin(form, id);
  const source = form.stored[form.slot[id]];
  if (live >= 0) {
    if (form.kind[live] === LEAF) return form.solved[live];
    const isRead =
      matchesContainerKind(form.kind[live], source) &&
      !excludesContainer(form, live);
    return isRead ? source : undefined;
  }
  const parent = form.parent[id];
  if (!form.live[parent] || form.kind[parent] !== ARRAY)
    return readUnownedValue(form, id);
  if (readSelection(form, id)?.selections.length === 0)
    return showsOwnRow(form, id) ? source : undefined;
  return isHiddenField(form, id) ? undefined : source;
}
