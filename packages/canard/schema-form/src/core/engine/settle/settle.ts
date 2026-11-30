import { commit } from './commit';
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
import type { AppliedWrite, WriteStep } from './types/writeStep';
import { MapKeys } from './utils/operation/MapKeys';
import { StoreOverlay } from './utils/operation/StoreOverlay';
import { applyInjectReturns } from './utils/operation/applyInjectReturns';
import { applyStepWrite } from './utils/operation/applyStepWrite';
import { chargeLineage } from './utils/operation/chargeLineage';
import { closeSettlement } from './utils/operation/closeSettlement';
import { establishSolve } from './utils/operation/establishSolve';
import { isAutomaticDisabled } from './utils/operation/isAutomaticDisabled';
import { keepDefaultMark } from './utils/operation/keepDefaultMark';
import { prepareOperation } from './utils/operation/prepareOperation';
import { readDetachedOutcome } from './utils/operation/readDetachedOutcome';
import { recordEvaluations } from './utils/operation/recordEvaluations';
import type { FailedEvaluation } from './utils/operation/recordEvaluations';
import { sourceSlot } from './utils/operation/sourceSlot';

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
  const startingInstance = input.kind === 'load' ? 0 : state.nextInstance;
  if (input.kind === 'load')
    for (const key of state.memory.keys()) callerMemory.set(key, undefined);
  const lineage = new Map<InstanceId, LineageCounts>();
  const failures = new Map<string, FailedEvaluation>();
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
  let completed = new Set<string>();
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
    applyStepWrite(caller, write, new Map(), load !== undefined);

  let first:
    | {
        readonly sources: StoreOverlay<string, FieldSource>;
        readonly memory: StoreOverlay<InstanceId, FieldMemory>;
        readonly completed: ReadonlySet<string>;
        readonly view: SolvedView;
        readonly nextInstance: InstanceId;
      }
    | undefined;
  let budget: BudgetFailure | undefined;
  let diagnostic:
    | Extract<CommitInput, { kind: 'firstSolveFailed' }>['diagnostic']
    | undefined;
  let current: SolvedView | undefined;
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
        .filter(({ write }) => write.mode === 'replace')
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
      predicate: state.predicate,
    });
    recordEvaluations(failures, result.evaluations);
    if (result.kind === 'budget') {
      budget = result.failure;
      diagnostic = result.diagnostic;
      break;
    }
    establishSolve(state, result, sources, memory, lineage, writes);
    current = result.view;
    nextInstance = result.nextInstance;
    previous = current;
    for (const { slot } of current.fields.values())
      if (slot !== undefined) completed.add(slot);
    if (!first) {
      first = { sources, memory, completed, view: current, nextInstance };
      sources = new StoreOverlay(sources);
      memory = new StoreOverlay(memory);
      completed = new Set(completed);
    }
    if (automaticOff) break;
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
      budget = chargeLineage(lineage, [origin.rule]);
      if (budget) break;
      applyStepWrite(
        step,
        pending,
        lineage.get(origin.rule.instance) ?? new Map(),
      );
      if (writes.length > 0) {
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
    if (budget) break;
    applyInjectReturns(step, layer.collectWrites(), lineage, failures);
    if (writes.length === 0) break;
    seen = current;
  }

  const checkpoint = budget ? (first ? 'firstSolved' : 'callerOnly') : 'final';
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
          completedLiveSlots: chosen.completed,
          memory: chosen.memory,
          sources: chosen.sources,
          callerSources,
          resolvers: state.resolvers,
          loadScopes: prepared.load?.scopes ?? [],
          disableAutomaticWrites: automaticOff,
          unsetOnInactive: state.unsetOnInactive,
        },
        (changes) =>
          closeSettlement(state, changes, { ...chosen, context, loadSnapshot }),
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
  if (budget) reports.push({ kind: 'budget', failure: budget });
  return {
    kind: 'settled',
    checkpoint,
    reports,
    published: result.published,
    clearedInteractions: result.clearedInteractions,
    arrayResult: prepared.arrayResult,
  };
}
