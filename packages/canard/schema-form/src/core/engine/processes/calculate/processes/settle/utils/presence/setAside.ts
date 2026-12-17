import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Aside } from '../../../../structures/state/types/aside';
import type { State } from '../../../../structures/state/types/state';
import { setHolder } from './setHolder';
import { journalWrite } from '../journal/journalWrite';
import { setAsideItems } from './setAside/setAsideItems';

/**
 * Set aside the slots under an occurrence (and its own when `self`), keeping what this operation supplied: each
 * descendant slot is recorded in `aside` with its source and holder before it reads ⊥ with no holder. Source and
 * holder changes are journaled.
 *
 * @param state - the mounted form; clears stored sources and holders.
 * @param id - an occurrence id whose slot and descendants are set aside.
 * @param self - whether `id`'s own slot is cleared (unless this operation supplied it).
 * @param aside - the record the slots are appended to.
 */
export function setAside(
  state: State,
  id: number,
  self: boolean,
  aside: Aside,
) {
  const at = state.slot[id];
  if (self && !state.supplied.has(at)) {
    journalWrite(state, state.stored, at, state.stored[at]);
    state.markSource(state, at);
    state.stored[at] = undefined;
  }
  const selected = state.template[aside.entering].selections?.has(state.local[aside.entering]);
  if (state.kind[id] === ARRAY && selected) return setAsideItems(state, id, aside);
  if (state.kind[id] !== OBJECT) return;
  const template = state.template[id];
  const instanceMap = state.instanceMap[id];
  const children = template.children[state.local[id]];
  for (let childIndex = 0; childIndex < children.length; childIndex++) {
    const child = instanceMap[children[childIndex]];
    const slot = state.slot[child];
    aside.slots.push(slot);
    aside.sources.push(state.stored[slot]);
    aside.holders.push(state.holder[slot]);
    if (!selected || !state.supplied.has(slot)) setHolder(state, slot, -1);
    setAside(state, child, true, aside);
  }
}
