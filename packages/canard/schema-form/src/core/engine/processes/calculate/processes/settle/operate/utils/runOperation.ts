import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  INTERACTION_RESET_SCOPE_FORM,
  LOAD_SCOPE_FORM_RESET,
  OPERATION_KIND_ARRAY,
  OPERATION_KIND_CONTEXT,
  OPERATION_KIND_LOAD,
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { AppliedInput } from '../../../../structures/state/types/appliedInput';
import type { Touch } from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { load } from './inputs/load';
import { resetSubtree } from './inputs/resetSubtree';
import { setContext } from './inputs/setContext';
import { settleFirst } from './inputs/settleFirst';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { findRoot } from '../../../../structures/state/utils/selections/findRoot';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import type { VerbEffect } from '../types/verbEffect';
import {
  ENTERING_KIND_ARRIVAL,
  ENTERING_KIND_RELOAD,
} from '../../constants/operationScope';
import { collectChanged, collectOperationReports } from '../../collect';
import { admitSubtree } from '../../utils/lifetimes/admitSubtree';
import { listSubtreeRefs } from '../../utils/lifetimes/listSubtreeRefs';
import { orderByLayout } from '../../utils/lifetimes/orderByLayout';
import { listSubtree } from '../../utils/lifetimes/listSubtree';
import { settleLifetimes } from '../../utils/lifetimes/settleLifetimes';
import { mountState } from './mountState';
import { savePreviousOriginals } from './runOperation/savePreviousOriginals';
import { markSourceAncestors } from './runOperation/markSourceAncestors';
import { appendInjectionTouches } from '../../utils/touches/appendInjectionTouches';
import { runArrayVerb } from './verbs/runArrayVerb';
import { writeTarget } from './writeTarget';

const NO_VERB: VerbEffect = {
  movedOccurrences: EMPTY_LIST,
  relocations: EMPTY_LIST,
  addressed: EMPTY_LIST,
  verbResult: undefined,
};
/**
 * Run one input as one operation of the computing part and report what it did: the
 * mount, also a load after first inputs that left no trace, creates the form; another first input runs on the state
 * before the first operation (`allocateState`), closed by `settleFirst` when it installed something, and every live
 * field arrives, else it leaves no trace; a later load loads the whole form; a write writes its
 * target whole or by merge; a context change, a subtree reset; an array verb edits its items. Whatever it was, the
 * lifetimes are settled from the liveness it changed (`settleLifetimes`). Those that began are listed as candidates in
 * layout order with the fields the commit changed; ended ones with their originals.
 * @param engineState - The engine state; creates or changes its `state`, records the context and admits lifetimes.
 * @param input - The operation.
 * @param target - The live field occurrence the input addresses, or -1 for a form-wide input.
 * @returns What the operation did; every member present (an absent optional one is undefined), one literal shape.
 * @throws BudgetError when the input cannot settle; the state then holds part of it and must be discarded.
 */
export function runOperation(
  engineState: EngineState,
  input: AppliedInput,
  target: number,
): OperationScope {
  const state = engineState.state;
  if (!state || (state.operation === 0 && input.kind === OPERATION_KIND_LOAD))
    return mountState(engineState, input);
  for (const ref of engineState.departed.splice(0)) engineState.idOf.delete(ref);
  const before = state.operation;
  const touches: Touch[] = [];
  let emission: OperationScope['emission'];
  let interactionResets: OperationScope['interactionResets'];
  let verb = NO_VERB;
  let loadScope = -1;
  let commits = false;
  if (input.kind === OPERATION_KIND_LOAD) {
    savePreviousOriginals(state);
    if (input.context !== undefined) engineState.context = input.context;
    if (input.scope === LOAD_SCOPE_FORM_RESET)
      interactionResets = { scope: INTERACTION_RESET_SCOPE_FORM, refs: listSubtreeRefs(engineState, findRoot(state)) };
    load(
      state,
      input.value,
      input.context === undefined ? undefined : { [$.Context]: input.context },
    );
    loadScope = 0;
  } else if (input.kind === OPERATION_KIND_CONTEXT) {
    engineState.context = input.value;
    setContext(state, { [$.Context]: input.value });
    commits = state.operation !== before;
  } else if (input.kind === OPERATION_KIND_RESET) {
    savePreviousOriginals(state);
    interactionResets = {
      scope: 'subtree',
      refs: listSubtreeRefs(engineState, target),
    };
    resetSubtree(state, target);
    loadScope = target;
  } else if (input.kind === OPERATION_KIND_ARRAY) {
    verb = runArrayVerb(engineState, state, input, target, touches);
  } else {
    emission = writeTarget(engineState, state, input, target, touches);
  }
  // Nothing is live before the first operation, so every live field arrives. A first input that installed
  // nothing leaves no trace: the form stays before its first operation.
  const isArrival = before === 0 && state.operation !== before;
  let inOrder: readonly number[] = EMPTY_LIST;
  let departures: OperationScope['departures'] = EMPTY_LIST;
  let { relocations } = verb;
  const changed =
    state.operation === before ? new Set<number>() : collectChanged(state);
  if (isArrival) {
    settleFirst(state);
    inOrder = admitSubtree(engineState, state, findRoot(state), []);
  } else if (state.operation !== before) {
    ({ departures, relocations } = settleLifetimes(
      engineState,
      state,
      relocations,
      changed,
    ));
    // The rows an edit moved keep their order, so they are not sorted again.
    const kept: number[] = [];
    for (const id of verb.movedOccurrences) if (state.live[id]) kept.push(id);
    inOrder = kept;
  }
  if (loadScope === 0) loadScope = findRoot(state);
  if (loadScope >= 0)
    for (const id of listSubtree(state, loadScope)) changed.add(id);
  markSourceAncestors(engineState, state, changed);
  const reports = collectOperationReports(engineState, state, before);
  if (state.injections) appendInjectionTouches(state, target, touches);
  return {
    candidates: orderByLayout(state, inOrder, changed),
    entering: isArrival
      ? ENTERING_KIND_ARRIVAL
      : input.kind === OPERATION_KIND_LOAD
        ? ENTERING_KIND_RELOAD
        : undefined,
    loadScope,
    target: target < 0 ? findRoot(state) : target,
    commits,
    interactionResets,
    touches,
    reports,
    emission,
    departures,
    relocations,
    addressed: verb.addressed,
    verbResult: verb.verbResult,
  };
}
