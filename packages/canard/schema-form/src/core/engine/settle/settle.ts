import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { ArrayOperation, FieldNodeRecord } from '../record';
import { FieldNodeWriteKind, WriteOption } from '../types/value';
import { sameValue } from '../utils/compute/sameValue';
import type { StorageTarget } from '../utils/paths/resolveStorageTargets';
import { commit } from './commit';
import { prepareMountInput } from './loadFieldNodeAtMount';
import { collectInjects, selectDefault } from './react';
import { solve } from './solve';
import type { InstanceId } from './types/address';
import type { CommitInput } from './types/commit';
import type { FieldMemory } from './types/fieldMemory';
import type { SettlementInput, SettlementOutcome } from './types/operation';
import type { BudgetFailure } from './types/settlementFailure';
import type { SettlementState } from './types/settlementState';
import type { LineageCounts } from './types/solve';
import type { SolvedView } from './types/solvedState';
import type { FieldSource, LoadProtection } from './types/sourceState';
import type { WriteRange } from './types/writeRange';
import type { AppliedWrite, WriteStep } from './types/writeStep';
import { assertVirtualWriteShape } from './utils/input/assertVirtualWriteShape';
import { composeBatchValue } from './utils/input/composeBatchValue';
import { MapKeys } from './utils/operation/MapKeys';
import { StoreOverlay } from './utils/operation/StoreOverlay';
import { applyFiringWrites } from './utils/operation/applyFiringWrites';
import { applyStepWrite } from './utils/operation/applyStepWrite';
import { callerWrite } from './utils/operation/callerWrite';
import { chargeLineage } from './utils/operation/chargeLineage';
import { closeSettlement } from './utils/operation/closeSettlement';
import { establishSolve } from './utils/operation/establishSolve';
import { isAutomaticDisabled } from './utils/operation/isAutomaticDisabled';
import { isLoadScope } from './utils/operation/isLoadScope';
import { isWithinPath } from './utils/operation/isWithinPath';
import { keepDefaultMark } from './utils/operation/keepDefaultMark';
import { prepareComposedWrites } from './utils/operation/prepareComposedWrites';
import { prepareOperation } from './utils/operation/prepareOperation';
import { readBudgetParticipants } from './utils/operation/readBudgetParticipants';
import { readCallerFormulaRefresh } from './utils/operation/readCallerFormulaRefresh';
import { readCausalLineage } from './utils/operation/readCausalLineage';
import { readDetachedOutcome } from './utils/operation/readDetachedOutcome';
import { readInputAddress } from './utils/operation/readInputAddress';
import { readRecordWriteTarget } from './utils/operation/readRecordWriteTarget';
import { recordEvaluations } from './utils/operation/recordEvaluations';
import type { FailedEvaluation } from './utils/operation/recordEvaluations';
import { runGuardedCallback } from './utils/operation/runGuardedCallback';
import { runRecordOperation } from './utils/operation/runRecordOperation';
import { sourceSlot } from './utils/operation/sourceSlot';
import { SUPPLIED_RECURSIVE_DEPTH } from './utils/operation/suppliedRecursiveDepth';
import { readArrayLength } from './utils/structure/readArrayLength';

/**
 * Apply one value or updater from the public record boundary.
 * @param node - Live node on the mounted form
 * @param input - Caller value or updater supplied at the entry
 * @param option - Write mode and automatic-write options
 * @param kind - Original transport used by delivery
 */
export function settleFieldNodeValue<Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: unknown,
  option: WriteOption,
  kind: FieldNodeWriteKind,
): void {
  const target = readRecordWriteTarget(node.path);
  const validate = (value: unknown) => {
    if (node.behavior.type === 'virtual') assertVirtualWriteShape(node, value);
    return value;
  };
  const normalized: SettlementInput =
    typeof input === 'function'
      ? {
          kind: 'update',
          target,
          update: (value) => validate(input(value)),
          option,
        }
      : {
          kind: 'write',
          write: callerWrite(target, validate(input), option),
        };
  runRecordOperation(node, normalized, kind, settle);
}

/**
 * Apply one array action through the mounted settlement boundary.
 * @param node - Live or retained public array reference
 * @param operation - Requested membership or position change
 * @returns Current length, the removed reading, the updated reading, or nothing
 */
export function settleFieldNodeItems<Self extends FieldNodeRecord<Self>>(
  node: Self,
  operation: ArrayOperation,
): unknown {
  const returnsLength =
    operation.kind === 'push' || operation.kind === 'insert';
  if (node.isDetached) return returnsLength ? readArrayLength(node) : undefined;
  if (node.behavior.type !== 'array') {
    node.behavior.arrange(node, operation);
    return;
  }
  const outcome = runRecordOperation(
    node,
    {
      kind: 'array',
      target: readRecordWriteTarget(node.path),
      operation,
      option: WriteOption.Overwrite,
    },
    FieldNodeWriteKind.CallerReplace,
    settle,
  );
  if (outcome.kind !== 'settled') return;
  if (returnsLength) return readArrayLength(node);
  if (operation.kind === 'update')
    return isArray(node.__value__) &&
      Number.isInteger(operation.index) &&
      operation.index >= 0
      ? node.__value__[operation.index]
      : undefined;
  return outcome.arrayResult;
}

/**
 * Replace the form context through the same committed boundary as value writes.
 * @param root - Form record whose context is supplied to authored declarations
 * @param context - Merged context supplied by the binding
 */
export function settleFieldNodeContext<Self extends FieldNodeRecord<Self>>(
  root: Self,
  context: Readonly<Dictionary<unknown>>,
): void {
  if (sameValue(root.runtime.context, context)) return;
  runRecordOperation(
    root,
    { kind: 'context', context, option: WriteOption.Overwrite },
    FieldNodeWriteKind.Automatic,
    settle,
  );
}

/**
 * Load one freshly mounted form through the operation and its load plan.
 * @param root - Public root receiving initial input
 * @param value - Raw load snapshot provided by the caller
 * @param option - Automatic-write mode of this load
 */
export function settleFieldNodeMount<Self extends FieldNodeRecord<Self>>(
  root: Self,
  value: unknown,
  option: WriteOption,
): void {
  root.runtime.diagnostics = { status: 'stable' };
  runRecordOperation(
    root,
    prepareMountInput(value, option),
    FieldNodeWriteKind.Load,
    settle,
  );
}

/**
 * Reset the form from a replacement load snapshot.
 * @param root - Mounted form receiving a new load baseline
 * @param value - Replacement input before interpretation
 * @param option - Automatic-write mode of this load
 */
export function settleFieldNodeFormReset<Self extends FieldNodeRecord<Self>>(
  root: Self,
  value: unknown,
  option: WriteOption,
): void {
  root.runtime.diagnostics = { status: 'stable' };
  runRecordOperation(
    root,
    { kind: 'load', scope: 'formReset', value, option },
    FieldNodeWriteKind.Load,
    settle,
  );
}

/**
 * Reset a live subtree from the aligned load snapshot.
 * @param node - Scope selected by the public reset boundary
 * @param option - Automatic-write mode of this scoped load
 */
export function settleFieldNodeSubtreeReset<Self extends FieldNodeRecord<Self>>(
  node: Self,
  option: WriteOption,
): void {
  if (node.isDetached) return;
  runRecordOperation(
    node,
    { kind: 'reset', target: readRecordWriteTarget(node.path), option },
    FieldNodeWriteKind.Load,
    settle,
  );
}

/**
 * Apply the caller layer already composed by the batch boundary.
 * @param node - Single target or root that owns the combined layer
 * @param value - Caller input after applying the batch's marks
 * @param kind - Kind used for public transport
 * @param option - Combined flags for this composition
 * @param source - Original binding origin when unanimous
 * @param coverage - Physical and logical decisions recorded while composing
 * @param virtualTargets - Members admitted when a single virtual input was marked
 * @param markRanges - Per-mark range sink during a reset barrier
 */
export function settleFieldNodeBatch<Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
  kind: FieldNodeWriteKind,
  option: WriteOption,
  source?: FieldNodeWriteKind,
  coverage?: readonly WriteRange[],
  virtualTargets?: readonly StorageTarget<Self>[],
  markRanges?: WriteRange[][],
): void {
  if (kind === FieldNodeWriteKind.Load && node === node.rootNode) {
    settleFieldNodeMount(node, value, option);
    return;
  }
  let ranges = coverage;
  const members = virtualTargets?.map(({ path, index }) =>
    callerWrite(
      readRecordWriteTarget(path),
      isArray(value) ? value[index] : undefined,
      option,
    ),
  );
  if (markRanges || virtualTargets) {
    const direct: WriteRange[] = [];
    composeBatchValue(
      node.rootNode,
      [
        {
          node,
          value,
          option,
          source:
            source === FieldNodeWriteKind.Input ||
            source === FieldNodeWriteKind.Automatic
              ? source
              : undefined,
          virtualTargets,
        },
      ],
      undefined,
      direct,
      undefined,
      'direct',
    );
    markRanges?.push(direct);
    if (virtualTargets) ranges = direct;
  }
  runRecordOperation(
    node,
    {
      kind: 'write',
      write: callerWrite(readRecordWriteTarget(node.path), value, option),
      composed:
        members ?? (coverage && prepareComposedWrites(value, coverage, option)),
    },
    source ?? kind,
    settle,
    ranges,
  );
}

/**
 * Settle one mounted operation and publish its selected checkpoint.
 * @param state - Root-owned source installation and previous successful baseline
 * @param input - One normalized input with its own automatic-write mode
 * @returns The committed publication or diagnostic and the edge's pending reports
 */
export function settle(
  state: SettlementState,
  input: SettlementInput,
): SettlementOutcome {
  if (state.refuseCallbackWrite) {
    state.refuseCallbackWrite(readInputAddress(state, input));
    return {
      kind: 'settled',
      checkpoint: 'final',
      published: state.diagnostic ?? state.baseline,
      reports: [],
      clearedInteractions: [],
    };
  }
  const detached = readDetachedOutcome(state, input);
  if (detached) return detached;
  const prepared = prepareOperation(state, input);
  const { baseline, context, loadSnapshot, option } = prepared;
  const automaticOff = isAutomaticDisabled(
    option,
    state.disableAutomaticWrites,
  );
  const callerSources = prepared.sources;
  const callerMemory = new StoreOverlay(state.memory);
  const startingInstance = state.nextInstance;
  if (input.kind === 'load')
    for (const key of state.memory.keys()) callerMemory.set(key, undefined);
  if (input.kind === 'reset' && prepared.load)
    for (const [instance, previous] of state.memory) {
      const field = state.baseline.fields.get(instance);
      if (field && isLoadScope(prepared.load, field.path))
        callerMemory.set(instance, {
          ...previous,
          derivedKey: undefined,
          hasTakenDefault: undefined,
          isEdited: false,
          isTouched: false,
        });
    }
  const lineage = new Map<InstanceId, LineageCounts>();
  const inheritedLineage = new Map<InstanceId, LineageCounts>();
  const failures = new Map<string, FailedEvaluation>();
  const warnings: Extract<
    SettlementOutcome,
    { kind: 'settled' }
  >['reports'][number][] = [];
  const installedPositions = new Set<string>();
  const marks = new Set<string>();
  for (const { slot, instance, path, parentSlot } of callerSources.values()) {
    if (instance !== undefined && callerMemory.get(instance)?.hasTakenDefault)
      marks.add(slot);
    const last = path.at(-1);
    const parent =
      parentSlot === undefined ? undefined : callerSources.get(parentSlot);
    if (typeof last === 'number' && last < (parent?.array?.length ?? 0))
      installedPositions.add(slot);
  }

  let previous = baseline;
  let seen = baseline;
  let nextInstance = startingInstance;
  let load: LoadProtection | undefined = prepared.load;
  let sources = callerSources;
  let memory = new StoreOverlay(callerMemory);
  let completed = new Set<InstanceId>();
  let writes: AppliedWrite[] = [];
  const caller: WriteStep = {
    blueprint: state.blueprint,
    sources,
    baseline: state.diagnostic
      ? { ...baseline, ...state.diagnostic }
      : baseline,
    applied: writes,
    load,
  };
  for (const write of prepared.writes)
    applyStepWrite(
      caller,
      write,
      new Map(),
      load !== undefined || prepared.installedValue,
    );
  const heldRecursion = state.recursiveInputRefusal;
  let recursiveInputRefusal =
    prepared.recursiveInputRefusal ??
    writes.find((write) => write.recursiveInputRefusal)
      ?.recursiveInputRefusal ??
    (input.kind !== 'load' &&
    heldRecursion &&
    !writes.some(({ path }) => isWithinPath(path, heldRecursion))
      ? heldRecursion
      : undefined);
  const suppliedLimitParent = recursiveInputRefusal?.slice(0, -1);
  let recursivePath: string | undefined;

  if (
    writes.length === 0 &&
    !prepared.hasCallerSourceEdits &&
    input.kind !== 'context' &&
    !prepared.load
  )
    return {
      kind: 'settled',
      checkpoint: 'final',
      published: state.diagnostic ?? state.baseline,
      reports: [],
      clearedInteractions: [],
      arrayResult: prepared.arrayResult,
    };

  let first:
    | {
        readonly sources: StoreOverlay<string, FieldSource>;
        readonly memory: StoreOverlay<InstanceId, FieldMemory>;
        readonly completed: ReadonlySet<InstanceId>;
        readonly view: SolvedView;
        readonly nextInstance: InstanceId;
      }
    | undefined;
  let budget: BudgetFailure | undefined;
  let budgetPhase: 'solve' | 'default' | 'inject' | 'materialize' = 'solve';
  let diagnostic:
    | Extract<CommitInput, { kind: 'firstSolveFailed' }>['diagnostic']
    | undefined;
  let current: SolvedView | undefined;
  let formulaRefresh: readonly InstanceId[] | undefined;
  sources = new StoreOverlay(callerSources);
  for (;;) {
    const result = solve({
      blueprint: state.blueprint,
      context,
      sources,
      memory,
      resolveSourceSlot: sourceSlot,
      previouslyLiveInstances: new MapKeys(previous.fields),
      nextInstance,
      lineage,
      load,
      invalidatedAncestors: writes
        .filter(({ invalidatesDescendants }) => invalidatesDescendants)
        .map(({ path }) => path),
      provenance: writes.map(
        ({ path, suppliedPaths, inheritedCounts }, writeOrdinal) => ({
          path,
          suppliedPaths,
          inheritedCounts,
          writeOrdinal,
        }),
      ),
      disableAutomaticWrites: automaticOff,
      suppliedDepthLimit: recursiveInputRefusal && SUPPLIED_RECURSIVE_DEPTH,
      predicate: state.predicate,
    });
    recordEvaluations(failures, result.evaluations);
    if (result.kind === 'budget') {
      budget = result.failure;
      if (budget.kind === 'lineage') budgetPhase = 'materialize';
      diagnostic = result.diagnostic;
      break;
    }
    establishSolve(
      state,
      result,
      sources,
      memory,
      lineage,
      inheritedLineage,
      writes,
    );
    current = result.view;
    nextInstance = result.nextInstance;
    previous = current;
    for (const instance of current.fields.keys()) completed.add(instance);
    if (!first) {
      if (!prepared.load)
        formulaRefresh = readCallerFormulaRefresh(caller, result);
      first = { sources, memory, completed, view: current, nextInstance };
      sources = new StoreOverlay(sources);
      memory = new StoreOverlay(memory);
      completed = new Set(completed);
    }
    if (recursiveInputRefusal && suppliedLimitParent)
      for (const { path } of current.fields.values()) {
        if (
          path.length !== suppliedLimitParent.length ||
          !isWithinPath(path, suppliedLimitParent)
        )
          continue;
        recursivePath = joinPointer(recursiveInputRefusal.map(String));
        recursiveInputRefusal = undefined;
        break;
      }
    if (automaticOff || recursivePath !== undefined) break;
    writes = [];
    const step: WriteStep = {
      blueprint: state.blueprint,
      sources,
      baseline: current,
      applied: writes,
      load,
    };
    const pending = selectDefault(
      current,
      baseline,
      marks,
      installedPositions,
      load,
    );
    if (pending) {
      const { origin } = pending;
      const staged = new StoreOverlay(sources);
      applyStepWrite({ ...step, sources: staged }, pending, new Map());
      if (writes.length > 0) {
        budget = chargeLineage(lineage, [origin.rule]);
        if (budget) {
          budgetPhase = 'default';
          break;
        }
        staged.flush((slot, source) => sources.set(slot, source));
        const charged = readCausalLineage(
          lineage,
          inheritedLineage,
          origin.rule,
        );
        writes = writes.map((write) => ({
          ...write,
          inheritedCounts: charged,
        }));
        marks.add(origin.slot);
        keepDefaultMark(memory, origin.rule.instance);
        if (load) {
          const anchors = writes
            .filter(({ value }) => value !== undefined)
            .map(({ path, value }) => ({
              source: {
                slot: origin.slot,
                path,
                template: state.blueprint.root.id,
                value,
              },
              origin: {
                kind: 'default' as const,
                declaration: origin.rule.declaration,
              },
            }));
          load = { ...load, anchors: [...load.anchors, ...anchors] };
        }
        continue;
      }
    }
    const layer = collectInjects(seen, current);
    budget = chargeLineage(lineage, layer.firings);
    if (budget) {
      budgetPhase = 'inject';
      break;
    }
    const returned = layer.collectWrites(
      (invoke) => runGuardedCallback(state, invoke),
      (writes, rule, refusal) =>
        applyFiringWrites(
          step,
          writes,
          readCausalLineage(lineage, inheritedLineage, rule),
          refusal,
        ),
    );
    for (const refusal of returned.refusedWrites ?? [])
      warnings.push({ kind: 'handlerWriteRefused', ...refusal });
    recordEvaluations(failures, returned.evaluations);
    if (writes.length === 0) break;
    seen = current;
  }

  const checkpoint =
    budget || recursivePath !== undefined
      ? first
        ? 'firstSolved'
        : 'callerOnly'
      : 'final';
  const chosen = budget
    ? first
    : current && { sources, memory, completed, view: current, nextInstance };
  const result = chosen
    ? commit(
        {
          kind: 'solved',
          blueprint: state.blueprint,
          baseline,
          solved: chosen.view,
          completedLiveInstances: chosen.completed,
          memory: chosen.memory,
          sources: chosen.sources,
          callerSources,
          resolvers: state.resolvers,
          runResolver: (invoke) => {
            const { result, refusedPath } = runGuardedCallback(state, invoke);
            if (refusedPath !== undefined)
              warnings.push({
                kind: 'resolverWriteRefused',
                path: refusedPath,
              });
            return result;
          },
          loadScopes: prepared.load?.scopes ?? [],
          disableAutomaticWrites: automaticOff,
          unsetOnInactive: state.unsetOnInactive,
        },
        (changes) =>
          closeSettlement(state, changes, {
            ...chosen,
            context,
            loadSnapshot,
            recursiveInputRefusal,
          }),
      )
    : commit(
        {
          kind: 'firstSolveFailed',
          diagnostic: diagnostic ?? baseline,
        },
        (changes) =>
          closeSettlement(state, changes, {
            sources: callerSources,
            nextInstance: startingInstance,
            context,
            loadSnapshot,
            recursiveInputRefusal,
          }),
      );
  recordEvaluations(failures, result.evaluations);
  const reports: Extract<
    SettlementOutcome,
    { kind: 'settled' }
  >['reports'][number][] = [...failures.values()].map((evaluation) => ({
    kind: 'declaration',
    evaluation,
  }));
  if (budget)
    reports.push({
      kind: 'budget',
      failure: budget,
      phase: budgetPhase,
      participants: readBudgetParticipants(
        budget,
        diagnostic ?? current ?? baseline,
      ),
    });
  if (recursivePath !== undefined)
    reports.push({
      kind: 'recursiveShape',
      error: new SchemaFormError(
        FormErrorCode.RecursiveShapeDiverged,
        `Recursive shape diverged at ${recursivePath}`,
        { path: recursivePath },
      ),
    });
  return {
    kind: 'settled',
    checkpoint,
    reports: [...warnings, ...reports],
    published: result.published,
    clearedInteractions: result.clearedInteractions,
    arrayResult: prepared.arrayResult,
    ...(formulaRefresh?.length && { formulaRefresh }),
  };
}
