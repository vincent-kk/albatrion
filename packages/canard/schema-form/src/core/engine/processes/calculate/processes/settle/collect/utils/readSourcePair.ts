import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import {
  LEAF,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { isExtraKey } from '../../../../structures/state/utils/readings/isExtraKey';
import { readCachedExtras } from '../../../../structures/state/utils/readings/readCachedExtras';
import { findLayoutTwin } from '../../../../structures/state/utils/selections/findLayoutTwin';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { keepEqualSource } from './sources/keepEqualSource';

/**
 * Read the stored value a field shows as its source and its extras: a leaf, or an object whose slot
 * holds no record, shows its slot as stored with no extras; an object whose slot holds a record shows the record of its
 * undeclared keys (`isExtraKey`), as stored, which are also its extras when there is at least one. The pair is read
 * again only when the slot holds another value than at the last read, so an unchanged object is not rescanned; a reread
 * whose entries equal the held ones in order and content returns the held pair, and a slot value equal in content to
 * the previous source returns that source (the identity promise of contract `Reading`: a member is a new object exactly when
 * it differs).
 * @param engineState - The engine state; keeps the last pair per lifetime.
 * @param state - The core state.
 * @param id - A field occurrence.
 * @param ref - The lifetime it holds.
 * @returns The source and the extras.
 */
export function readSourcePair(
  engineState: EngineState,
  state: State,
  id: number,
  ref: number,
): readonly [unknown, Readonly<Record<string, unknown>> | undefined] {
  const at = state.slot[id];
  const stored = state.stored[at];
  const kind = state.kind[id];
  if (kind === LEAF || !isPlainObject(stored))
    return [
      keepEqualSource(engineState.readings.get(ref)?.source, stored),
      undefined,
    ];
  const object = kind === OBJECT ? id : findLayoutTwin(state, id, OBJECT);
  if (object < 0)
    return [
      keepEqualSource(engineState.readings.get(ref)?.source, stored),
      undefined,
    ];
  const held = engineState.sourcePairs.get(ref);
  if (held?.[0] === stored) return [held[1], held[2]];
  const extras: Record<string, unknown> = {};
  const cached = readCachedExtras(state, object, at);
  if (cached === undefined) {
    for (const key of Object.keys(stored))
      if (isExtraKey(state, object, stored, key))
        setDataProperty(extras, key, stored[key]);
  } else if (cached !== null) {
    for (const [key] of cached) setDataProperty(extras, key, stored[key]);
  }
  const kept =
    held && isPlainObject(held[1]) && isSameEntries(held[1], extras)
      ? held[1]
      : extras;
  const pair: readonly [
    Readonly<Record<string, unknown>>,
    Readonly<Record<string, unknown>> | undefined,
  ] = [kept, Object.keys(kept).length ? kept : undefined];
  if (ref >= 0) engineState.sourcePairs.set(ref, [stored, pair[0], pair[1]]);
  return pair;
}

function isSameEntries(
  held: Readonly<Record<string, unknown>>,
  next: Record<string, unknown>,
): boolean {
  const keys = Object.keys(held);
  const nextKeys = Object.keys(next);
  return (
    keys.length === nextKeys.length &&
    keys.every(
      (key, index) =>
        key === nextKeys[index] && isDeepSame(held[key], next[key]),
    )
  );
}
