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
import type {
  SettledOutcome,
  Touch,
} from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { load } from './inputs/load';
import { resetSubtree } from './inputs/resetSubtree';
import { setContext } from './inputs/setContext';
import { settleFirst } from './inputs/settleFirst';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import type { VerbEffect } from '../types/verbEffect';
import {
  ENTERING_KIND_ARRIVAL,
  ENTERING_KIND_RELOAD,
} from '../../constants/operationScope';
import { appendOperationReports, collectChanged } from '../../collect';
import { admitSubtree } from '../../utils/lifetimes/admitSubtree';
import { diffInjectionLifetimes } from '../../utils/lifetimes/diffInjectionLifetimes';
import { diffLifetimes } from '../../utils/lifetimes/diffLifetimes';
import { listSubtreeRefs } from '../../utils/lifetimes/listSubtreeRefs';
import { orderByLayout } from '../../utils/lifetimes/orderByLayout';
import { reconcileGateLifetimes } from '../../utils/lifetimes/reconcileGateLifetimes';
import { listSubtree } from '../../utils/lifetimes/listSubtree';
import { mountState } from './mountState';
import { savePreviousOriginals } from './runOperation/savePreviousOriginals';
import { markSourceAncestors } from './runOperation/markSourceAncestors';
import { appendInjectionTouches } from '../../utils/touches/appendInjectionTouches';
import { runArrayVerb } from './verbs/runArrayVerb';
import { writeTarget } from './writeTarget';

const NO_VERB: VerbEffect = {
  departures: EMPTY_LIST,
  relocations: EMPTY_LIST,
  addressed: EMPTY_LIST,
  verbResult: undefined,
};
/**
 * Run one input as one operation of the computing part and report what it did: the
 * mount, also a load after first inputs that left no trace, creates the form; another first input runs on the state
 * before the first operation (`allocateState`), closed by `settleFirst` when it installed something, and every live
 * field arrives, else it leaves no trace; a later load loads the whole form; a write writes its
 * target whole or by merge; a context change, a subtree reset; an array verb edits its items. Lifetimes that began are
 * admitted and listed as candidates in layout order with the fields the commit changed; ended ones with their originals.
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
  engineState.childLayouts?.clear();
  for (const ref of engineState.departed.splice(0)) engineState.idOf.delete(ref);
  state.ruleFailures = state.gateFailures = state.selectedFailures = undefined;
  state.inputReports = state.refusedWrites = undefined;
  state.sourceTouched.length = state.sourceBefore.length = 0;
  state.committedFlips = undefined;
  const before = state.operation;
  const touches: Touch[] = [];
  const began: number[] = [];
  let emission: OperationScope['emission'];
  let interactionResets: OperationScope['interactionResets'];
  let departures: SettledOutcome['departures'] = EMPTY_LIST;
  let verb = NO_VERB;
  let loadScope = -1;
  let isWrite = false;
  let commits = false;
  if (input.kind === OPERATION_KIND_LOAD) {
    savePreviousOriginals(state);
    if (input.context !== undefined) engineState.context = input.context;
    if (input.scope === LOAD_SCOPE_FORM_RESET)
      interactionResets = { scope: INTERACTION_RESET_SCOPE_FORM, refs: listSubtreeRefs(engineState, 0) };
    load(
      state,
      input.value,
      input.context === undefined ? undefined : { [$.Context]: input.context },
    );
    loadScope = 0;
    departures = diffLifetimes(engineState, state, 0, began);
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
    departures = diffLifetimes(engineState, state, target, began);
  } else if (input.kind === OPERATION_KIND_ARRAY) {
    isWrite = true;
    verb = runArrayVerb(engineState, state, input, target, touches, began);
    departures = verb.departures;
  } else {
    isWrite = true;
    emission = writeTarget(engineState, state, input, target, touches);
    departures = diffLifetimes(engineState, state, target, began);
  }
  // Nothing is live before the first operation, so every live field arrives. A first input that installed
  // nothing leaves no trace: the form stays before its first operation.
  const isArrival = before === 0 && state.operation !== before;
  if (isArrival) {
    settleFirst(state);
    admitSubtree(engineState, state, 0, began);
  }
  departures = diffInjectionLifetimes(
    engineState,
    state,
    loadScope >= 0 ? loadScope : target,
    before,
    began,
    departures,
  );
  const changed =
    state.operation === before ? new Set<number>() : collectChanged(state);
  const lifetimeChanges = reconcileGateLifetimes(
    engineState,
    state,
    verb,
    departures,
    changed,
    before,
  );
  if (loadScope >= 0)
    for (const id of listSubtree(state, loadScope)) changed.add(id);
  markSourceAncestors(engineState, state, changed);
  const reports = appendOperationReports(engineState, state, before);
  appendInjectionTouches(state, target, touches);
  return {
    candidates: orderByLayout(state, began, changed),
    entering: isArrival
      ? ENTERING_KIND_ARRIVAL
      : input.kind === OPERATION_KIND_LOAD
        ? ENTERING_KIND_RELOAD
        : undefined,
    loadScope,
    target: target < 0 ? 0 : target,
    isWrite,
    commits,
    interactionResets,
    touches,
    reports,
    emission,
    departures: lifetimeChanges.departures,
    relocations: lifetimeChanges.relocations,
    addressed: verb.addressed,
    verbResult: verb.verbResult,
  };
}
