import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, LEAF } from '../../../graph/constants/occurrenceKinds';
import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import type { FormReading } from '../../types/formReading';
import { resolveLiveItem } from '../selections/resolveLiveItem';
import { findSourceChild } from './findSourceChild';
import { isExtraKey } from './isExtraKey';
import { isMisfit } from './isMisfit';
import { readPayload } from './readPayload';

/**
 * Collect the source an instance carries when it moves: its own stored source merged with its descendants'; a leaf or
 * a value an array has itself comes whole. With an
 * empty-item token, as an input compares its emission (contract `Calculator.readStored`), an item position that holds
 * no source, or a `null` that stands for none, while the item has no value and is no misfit collects the token.
 * @param state - The state; reads `stored`, `items`, liveness, solved values and the template's child index, and changes nothing.
 * @param id - An occurrence id; for a name with several alternative children the live one (else the first) answers,
 *   and a virtual child contributes nothing.
 * @param emptyItem - The token for an empty item; undefined collects the stored source there.
 * @returns A fresh copy, or undefined when nothing is stored there.
 */
export function collectSource(
  state: FormReading,
  id: number,
  emptyItem?: unknown,
): unknown {
  const at = state.slot[id];
  const kind = state.kind[id];
  if (emptyItem !== undefined && isEmptyItem(state, id)) return emptyItem;
  if (kind === LEAF || state.ownRows[at] !== undefined)
    return removeUndefined(
      readPayload(state, at),
      COPY_REMOVE_UNDEFINED_OPTIONS,
    );
  if (kind === ARRAY) {
    const items = state.items[id]!;
    const out = new Array<unknown>(state.members[id]);
    for (let outIndex = 0; outIndex < out.length; outIndex++)
      out[outIndex] = collectSource(
        state,
        resolveLiveItem(state, items[outIndex]),
        emptyItem,
      );
    return out;
  }
  const base = state.stored[at];
  if (base !== undefined && !isPlainObject(base))
    return removeUndefined(base, COPY_REMOVE_UNDEFINED_OPTIONS);
  const template = state.contentTemplate[id];
  const byKey = template.childByKey[state.contentLocal[id]]!;
  const out: Record<string, unknown> = {};
  if (isPlainObject(base))
    for (const key of Object.keys(base))
      if (isExtraKey(state, id, base, key))
        setDataProperty(
          out,
          key,
          removeUndefined(base[key], COPY_REMOVE_UNDEFINED_OPTIONS),
        );
  for (const [name, alternatives] of byKey) {
    const child = findSourceChild(state, id, name, alternatives, out);
    if (child < 0) continue;
    const sourceValue = collectSource(state, child, emptyItem);
    if (sourceValue !== undefined) setDataProperty(out, name, sourceValue);
  }
  return base === undefined && isEmptyObject(out) ? undefined : out;
}

/** Whether an item position holds no source, or `null`, while its live item has no value and is no misfit. */
function isEmptyItem(state: FormReading, id: number): boolean {
  return (
    readPayload(state, state.slot[id]) == null &&
    state.kind[state.parent[id]] === ARRAY &&
    state.solved[id] === undefined &&
    !isMisfit(state, id)
  );
}
