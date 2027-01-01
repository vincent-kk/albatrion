import { isArray } from '@winglet/common-utils/filter';

import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import type { Reading } from '../../../../structures/contract/types/calculator';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import { sameList } from '../../../../../../foundations/utils/compute/sameList';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../structures/state/utils/selections/findSourceLayout';
import { readAbsentRows } from '../../../../structures/state/utils/selections/readAbsentRows';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { readPresentation } from './buildReading/readPresentation';
import { readKinds } from './buildReading/readKinds';
import { readLiveChildren } from './buildReading/readLiveChildren';
import { isMisfit } from '../../../../structures/state/utils/readings/isMisfit';
import { readExtent } from '../../../../structures/state/utils/readings/readExtent';
import { CONTAINER_NAMES } from '../../constants/containerNames';
import { isSameReading } from './isSameReading';
import { readFacts } from '../../utils/lifetimes/readFacts';
import { readRef } from '../../utils/lifetimes/readRef';
import { readSegments } from '../../utils/lifetimes/readSegments';
import { readSourcePair } from './readSourcePair';
import { readFieldOutput } from '../../utils/lifetimes/readFieldOutput';
import { readAssembledSource } from './sources/readAssembledSource';
import { readUndeclaredRows } from './sources/readUndeclaredRows';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';

/**
 * Build the reading of a live lifetime at the current boundary (contract `Reading`): the static
 * facts of its compiled edge (an item field's through its template), its current address, its published value, its
 * output as it appears in its parent's output (an empty container or string is omitted below the root unless `omitEmpty` keeps it), its
 * stored source and extras, its flags (the static part joined with each flag expression's solved value),
 * its required and misfit marks, an array's extent as `itemCount`, and its live children in layout
 * order (an array's items in position order). Rebuild a child list when a direct child lifetime changes or
 * an array's membership changes (`State.itemsAt`), also when the field shows an object now, and retain the previous list when its refs still agree. The previous address is kept when
 * equal in content. The previous reading itself is returned when every member is the same (the identity promise
 * of contract `Reading`: a reading is a new object exactly when it differs).
 * @param engineState - The engine state; reads the compiled facts, the refs and the previous reading.
 * @param state - The core state of the mounted form.
 * @param id - A live field occurrence.
 * @param ref - The lifetime it holds.
 * @returns A frozen reading; never mutated afterwards.
 */
export function buildReading(engineState: EngineState, state: State, id: number, ref: number): Reading {
  const facts = readFacts(engineState, state, id);
  const selected = state.template[id].selections?.has(state.local[id]) ? readSelection(state, id) : undefined;
  const value = state.published[id];
  // An installed item list shows its members' sources. A rejected record takes the ordinary own-source path.
  const [source, extras] = isArray(state.stored[state.slot[id]]) && state.kind[findSourceLayout(state, id)] === ARRAY
    ? [readAssembledSource(engineState, state, id), readUndeclaredRows(state, id, engineState.readings.get(ref)?.extras)] : readSourcePair(engineState, state, id, ref);
  const previous = engineState.readings.get(ref);
  const groups = selected?.activeGatedBranches;
  const kinds = selected?.kinds ?? facts.kinds;
  const strategy = selected?.isEditedWhole ? NODE_STRATEGY_TERMINAL : facts.strategy;
  const childRefs = strategy === NODE_STRATEGY_TERMINAL ? null : readLiveChildren(engineState, state, id, previous?.childRefs);
  const segments = keepSegments(previous?.segments, readSegments(engineState, state, id));
  const { isVisible, isReadOnly, isDisabled, isRequired } = readPresentation(
    state, id, facts, selected, facts.isRequired,
  );
  // Every member is always there: a spread in the literal makes the engine add those after it one by one, for each reading.
  const reading: Reading = {
    edge: selected?.edge ?? facts.edge, typedEdge: selected?.typedEdge, selections: selected?.selections ?? facts.selections, settings: selected?.settings, written: selected?.written,
    hasSeveralShapes: selected?.hasSeveralShapes, typedContribution: selected?.typedContribution, canTakeRows: selected?.canTakeRows,
    kinds: previous && previous.kinds !== kinds ? readKinds(previous.kinds, kinds) : kinds, namedKinds: selected?.namedKinds, hasTypeConflict: selected?.hasTypeConflict ?? false,
    container: CONTAINER_NAMES[state.kind[id]], conflict: selected?.conflict, absentRows: state.template[id].absentRows?.has(state.local[id]) ? readAbsentRows(state, id) : undefined,
    activeGatedBranches: groups && isDeepSame(previous?.activeGatedBranches, groups) ? previous?.activeGatedBranches : groups,
    segments, parentRef: state.parent[id] < 0 ? undefined : toOccurrenceRef(readRef(engineState, state, state.parent[id])), strategy,
    value, output: readFieldOutput(state, id), source, extras, itemCount: state.kind[id] === ARRAY ? readExtent(state, id) : 0,
    isVisible, isReadOnly, isDisabled, isRequired,
    isMisfit: isMisfit(state, id), childRefs,
  };
  return previous && previous.segments === segments && isSameReading(previous, reading) ? previous : Object.freeze(reading);
}

function keepSegments(previous: readonly (string | number)[] | undefined, next: readonly (string | number)[]): readonly (string | number)[] {
  if (!previous || previous === next) return next;
  return sameList(previous, next) ? previous : Object.freeze(next);
}
