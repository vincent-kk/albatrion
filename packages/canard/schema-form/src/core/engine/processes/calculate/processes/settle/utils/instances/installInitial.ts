import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import { installInitialContents } from './installInitial/installInitialContents';
import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { recordLoadInitial } from '../selections/recordLoadInitial';
import { prepareInitialRoute } from './prepareInitialRoute';
import { deferCalculatedPortion } from './deferCalculatedPortion';
import { fillEmptyItem } from './fillEmptyItem';
import { rememberLoadedContainer } from './rememberLoadedContainer';
import { installInitialTwinRoots } from './installInitial/installInitialTwinRoots';

/**
 * Store the load data or an item's supplied value: every declared field takes its portion, live or not, and array
 * items are aligned with the data by index (retiring surplus items, creating missing ones). MODEL 411: "An item
 * slot's original is the portion of the load data that created it, the value supplied at insertion, or absence for a
 * slot created by a whole write, including every item of an array the write recreates".
 *
 * @param form - the mounted form; writes `stored`, `original`, `protectedSlots` and the item lists.
 * @param id - an occurrence id whose subtree takes `value`.
 * @param value - the portion of the data for `id`'s address.
 * @param withOriginal - false inside an item that a whole write or a template shift created, so no original is kept.
 * @throws "unsupported: ..." via refuseUnsupported when an array extent vacates tuple prefix places.
 */
export function installInitial(
  form: Form,
  id: number,
  value: unknown,
  withOriginal = true,
) {
  const current = form.kind[id];
  if (current !== LEAF && form.injections?.installingLayout && deferCalculatedPortion(form, id, value)) return;
  const template = form.template[id];
  const local = form.local[id];
  const kind = current !== LEAF && template.sourceRoutes?.get(local)?.isMixed ? prepareInitialRoute(form, id, value) : current;
  if (template.selections?.has(local)) installInitialTwinRoots(form, id, value, withOriginal, installInitial);
  form.markSource(form, form.slot[id]);
  if (form.loadInitial) recordLoadInitial(form, form.slot[id], value);
  if (form.loading && template.selections && value !== undefined) form.supplied.add(form.slot[id]);
  form.stored[form.slot[id]] = value;
  if (form.injections && form.loading) rememberLoadedContainer(form, id, value);
  if (kind === LEAF) {
    form.stored[form.slot[id]] = removeUndefined(fillEmptyItem(form, id, value), COPY_REMOVE_UNDEFINED_OPTIONS);
    if (form.loading && !form.injections?.writeAncestry && form.readAccepted[id](form, id, value) !== undefined)
      form.protectedSlots.add(form.slot[id]);
    return;
  }
  installInitialContents(form, id, value, kind, withOriginal, installInitial);
}
