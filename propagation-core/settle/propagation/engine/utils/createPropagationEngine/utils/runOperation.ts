import type { OperationInput, OperationServices } from '../../../../../types/engineContract/formEngine';
import type { Report, Touch } from '../../../../../types/engineContract/operationOutcome';
import { load, resetSubtree, setContext } from '../../../../operation';
import type { EngineState } from '../../../../types/engineState';
import type { OperationScope } from '../../../../types/operationScope';
import { collectBudgetReport } from './collectBudgetReport';
import { collectChanged } from './collectChanged';
import { collectFailureReports } from './collectFailureReports';
import { listSubtree } from './listSubtree';
import { mountForm } from './mountForm';
import { writeTarget } from './writeTarget';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Run one input as one operation of the computing part (MODEL 335, 337, 387, 409, 411) and report what it did: the mount
 * creates the form; a later load loads the whole form; a write or an update writes its target whole or by merge; a
 * context change, a subtree reset. An array verb is outside the compiled scope (plain forms have no array).
 * @param state - The engine state; creates or changes its form and records the context.
 * @param input - The operation.
 * @param services - Per-call services; `disableAutomaticWrites` holds formulas and defaults off for an input that states
 *   no `automatic` choice of its own (a load or a context change).
 * @param target - The live field occurrence the input addresses, or -1 for a form-wide input.
 * @returns What the operation did; every member present (an absent optional one is undefined), one literal shape.
 * @throws Error for an array verb, or a mount with automatic writes off (the computing part loads with them on).
 */
export function runOperation(state: EngineState, input: OperationInput, services: OperationServices, target: number): OperationScope {
  const fieldCount = state.compiled.fields.length;
  const manual = 'automatic' in input ? !input.automatic : services.disableAutomaticWrites;
  state.compiled.failures.causes.clear();
  const form = state.form;
  if (input.kind === 'array') throw new Error('unsupported: array verb on a plain form');
  if (!form) return mountForm(state, input, manual);
  form.sourceTouched.length = 0;
  form.sourceBefore.length = 0;
  const before = form.operation;
  const reports: Report[] = [];
  const touches: Touch[] = [];
  let emission: OperationScope['emission'];
  let interactionResets: OperationScope['interactionResets'];
  let loadScope = -1;
  let isWrite = false;
  let commits = false;
  if (input.kind === 'load') {
    if (input.context !== undefined) state.context = input.context;
    load(form, input.value, manual);
    loadScope = 0;
    if (input.scope === 'formReset') interactionResets = { scope: 'form', refs: listSubtree(form, 0).map(toOccurrenceRef) };
  } else if (input.kind === 'context') {
    state.context = input.value;
    setContext(form, { '@': input.value }, manual);
    commits = form.operation !== before;
  } else if (input.kind === 'reset') {
    resetSubtree(form, target);
    loadScope = target;
    interactionResets = { scope: 'subtree', refs: listSubtree(form, target).map(toOccurrenceRef) };
  } else {
    isWrite = true;
    emission = writeTarget(state, form, input, target, manual, reports, touches);
  }
  const changed = form.operation === before ? [] : collectChanged(form, fieldCount);
  const scoped = loadScope < 0 ? changed : mergeAscending(changed, listSubtree(form, loadScope));
  reports.push(...collectFailureReports(state));
  const budget = collectBudgetReport(state, form);
  if (budget) reports.push(budget);
  return {
    candidates: scoped, entering: input.kind === 'load' ? 'reload' : undefined, loadScope,
    target: target < 0 ? 0 : target, isWrite, commits, interactionResets, touches, reports, emission,
  };
}

function mergeAscending(left: readonly number[], right: readonly number[]): number[] {
  return [...new Set([...left, ...right])].sort((a, b) => a - b);
}
