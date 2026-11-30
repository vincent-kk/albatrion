import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';
import { commit } from '../commit';
import { collectInjects, selectDefault } from '../react';
import { solve } from '../solve';
import type { InstanceId } from '../types/address';
import type { CommitInput } from '../types/commit';
import type { FieldMemory } from '../types/fieldMemory';
import type { SettlementInput, SettlementOutcome } from '../types/operation';
import type { BudgetFailure } from '../types/settlementFailure';
import type { SettlementState } from '../types/settlementState';
import type { LineageCounts } from '../types/solve';
import type { SolvedView } from '../types/solvedState';
import type { FieldSource, LoadProtection } from '../types/sourceState';
import type { AppliedWrite, WriteStep } from '../types/writeStep';
import { MapKeys } from './utils/budget/MapKeys';
import { StoreOverlay } from '../utils/sources/StoreOverlay';
import { applyFiringWrites } from './utils/writes/applyFiringWrites';
import { applyStepWrite } from './utils/writes/applyStepWrite';
import { chargeLineage } from './utils/budget/chargeLineage';
import { closeSettlement } from '../commit';
import { establishSolve } from './utils/checkpoint/establishSolve';
import { isAutomaticDisabled } from './utils/inputs/isAutomaticDisabled';
import { isLoadScope } from '../utils/loadProtection/isLoadScope';
import { isWithinPath } from '../utils/readings/isWithinPath';
import { keepDefaultMark } from './utils/checkpoint/keepDefaultMark';
import { prepareOperation } from './utils/inputs/prepareOperation';
import { readBudgetParticipants } from './utils/budget/readBudgetParticipants';
import { readCallerFormulaRefresh } from './utils/checkpoint/readCallerFormulaRefresh';
import { readCausalLineage } from './utils/budget/readCausalLineage';
import { readDetachedOutcome } from './utils/inputs/readDetachedOutcome';
import { readInputAddress } from './utils/inputs/readInputAddress';
import { recordEvaluations } from './utils/budget/recordEvaluations';
import type { FailedEvaluation } from './utils/budget/recordEvaluations';
import { runGuardedCallback } from './utils/budget/runGuardedCallback';
import { sourceSlot } from '../utils/sources/sourceSlot';
import { alignWrittenArraySnapshot } from './utils/load/alignWrittenArraySnapshot';
import { SUPPLIED_RECURSIVE_DEPTH } from '../utils/loadProtection/suppliedRecursiveDepth';

/**
 * Settle one mounted operation and publish its selected checkpoint.
 * @param state - Root-owned source installation and previous successful baseline
 * @param input - One normalized input with its own automatic-write mode
 * @returns The committed publication or diagnostic and the edge's pending reports
 */
export function operation(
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
  const alignedSnapshot = input.kind === 'write' || input.kind === 'update'
    ? alignWrittenArraySnapshot(loadSnapshot, state.sources, chosen?.sources ?? callerSources)
    : loadSnapshot;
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
            loadSnapshot: alignedSnapshot,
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
            loadSnapshot: alignedSnapshot,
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
