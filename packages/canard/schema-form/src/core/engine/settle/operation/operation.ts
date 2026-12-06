import type { SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { commit } from '../commit';
import { closeSettlement } from '../commit';
import { collectInjects, selectDefault } from '../react';
import { solve } from '../solve';
import type { InstanceId } from '../types/address';
import type { ChargeLedger } from '../types/budget';
import type { CommitInput } from '../types/commit';
import type { DerivedKey } from '../types/fieldMemory';
import type {
  AutomaticWriteKind,
  SettlementInput,
  SettlementOutcome,
} from '../types/operation';
import type {
  BudgetFailure,
  DeclarationEvaluation,
} from '../types/settlementFailure';
import type {
  OperationServices,
  SettlementState,
} from '../types/settlementState';
import type { LineageCounts, SolveInput } from '../types/solve';
import type { SolvedView } from '../types/solvedState';
import type { SourceCandidate } from '../types/sourceCandidate';
import type {
  FieldSource,
  LoadProtection,
  StrategyOpening,
} from '../types/sourceState';
import type { AppliedWrite, WriteStep } from '../types/writeStep';
import { createLineage } from '../utils/budget/createLineage';
import { createWriteBirths } from '../utils/budget/createWriteBirths';
import { createProtectionTypeReader } from '../utils/loadProtection/createProtectionTypeReader';
import { isLoadScope } from '../utils/loadProtection/isLoadScope';
import { sameModelValue } from '../utils/readings/sameModelValue';
import { SlotBindings } from '../utils/sources/SlotBindings';
import { StoreOverlay } from '../utils/sources/StoreOverlay';
import { sourceSlot } from '../utils/sources/sourceSlot';
import { CYCLIC_INPUT } from '../utils/writes/copyCallerInput';
import { readArrayResult } from './utils/arrays/readArrayResult';
import { newlyLiveByFields } from '../utils/readings/newlyLiveByFields';
import { CompletedLifetimes } from './utils/checkpoint/CompletedLifetimes';
import { MapKeys } from './utils/budget/MapKeys';
import { chargeLineage } from './utils/budget/chargeLineage';
import { compareDeclarationFailures } from './utils/budget/compareDeclarationFailures';
import { readBudgetParticipants } from './utils/budget/readBudgetParticipants';
import { readCausalLineage } from './utils/budget/readCausalLineage';
import { readRecursiveShapeError } from './utils/budget/readRecursiveShapeError';
import { recordEvaluations } from './utils/budget/recordEvaluations';
import type { FailedEvaluation } from './utils/budget/recordEvaluations';
import { runGuardedCallback } from './utils/budget/runGuardedCallback';
import {
  type FirstCheckpoint,
  captureFirstCheckpoint,
} from './utils/checkpoint/captureFirstCheckpoint';
import { establishSolve } from './utils/checkpoint/establishSolve';
import { keepDefaultMark } from './utils/checkpoint/keepDefaultMark';
import { openCanonicalBindings } from './utils/checkpoint/openCanonicalBindings';
import { isAutomaticDisabled } from './utils/inputs/isAutomaticDisabled';
import { prepareOperation } from './utils/inputs/prepareOperation';
import { readDetachedOutcome } from './utils/inputs/readDetachedOutcome';
import { readInputAddress } from './utils/inputs/readInputAddress';
import { alignWrittenArrayOrigins } from './utils/load/alignWrittenArrayOrigins';
import { recordDefaultProtection } from './utils/load/recordDefaultProtection';
import { remapArrayOrigins } from './utils/load/remapArrayOrigins';
import { recordLastAutomaticWrite } from './utils/publication/recordLastAutomaticWrite';
import { applyFiringWrites } from './utils/writes/applyFiringWrites';
import { applyStepWrite } from './utils/writes/applyStepWrite';
import { collectForeignReactionWrites } from './utils/writes/collectForeignReactionWrites';
import { readInputEmission } from './utils/writes/readInputEmission';
import { readPreviousSourceBindings } from './utils/writes/readPreviousSourceBindings';

/**
 * Settle one mounted operation and publish its selected checkpoint.
 * @param state - Root-owned source installation and previous successful baseline
 * @param input - One normalized input with its own automatic-write mode
 * @param services - Current form options and resolver registrations; the commit installs them
 * @param captureInputEmission - Whether the entry came from the mounted input itself
 * @returns The committed publication or diagnostic and the edge's pending reports
 */
export function operation(
  state: SettlementState,
  input: SettlementInput,
  services: OperationServices = state,
  captureInputEmission = false,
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
  const baselineAtEntry = state.baseline;
  const prepared = prepareOperation(state, input);
  const { baseline, context, loadSnapshot, option } = prepared;
  const automaticOff = isAutomaticDisabled(
    option,
    services.disableAutomaticWrites,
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
  const chargeLedger: ChargeLedger<InstanceId> = {
    lineage,
    volumes: new Map(),
    layer: 0,
  };
  const inheritedLineage = new Map<InstanceId, LineageCounts>();
  const failures = new Map<string, FailedEvaluation | undefined>();
  const warnings: Extract<
    SettlementOutcome,
    { kind: 'settled' }
  >['reports'][number][] = [];
  const refuseValue = (path: string) => {
    warnings.push({ kind: 'valueRefused', path });
  };
  if (prepared.refusedValuePath !== undefined)
    refuseValue(prepared.refusedValuePath);
  const refusedDeclarations = new Set<string>();
  const refusedDefaults = new Set<InstanceId>();
  const recordRefusals = (evaluations: readonly DeclarationEvaluation[]) => {
    for (const { instance, declaration, refusedValuePath } of evaluations) {
      if (refusedValuePath === undefined) continue;
      const key = JSON.stringify([instance, declaration, refusedValuePath]);
      if (refusedDeclarations.has(key)) continue;
      refusedDeclarations.add(key);
      refuseValue(refusedValuePath);
    }
  };
  const marks = new Set<InstanceId>();
  for (const { instance } of callerSources.values())
    if (instance !== undefined && callerMemory.get(instance)?.hasTakenDefault)
      marks.add(instance);

  let previous = baseline;
  let seen = baseline;
  let nextInstance = startingInstance;
  let load: LoadProtection | undefined = prepared.load;
  const strategyOpenings = new Map<string, StrategyOpening>();
  let sources = callerSources;
  let memory = new StoreOverlay(callerMemory);
  let completed = new Set<InstanceId>();
  let writes: AppliedWrite[] = [];
  const candidates = new Map<
    string,
    Map<NonNullable<FieldSource['nodeType']>, SourceCandidate>
  >();
  const addressedWrites = new Map<string, boolean>();
  for (const path of prepared.writtenPaths ?? [])
    addressedWrites.set(path, false);
  const reactionAddresses = new Map<string, boolean>();
  let previousSources:
    | ReturnType<typeof readPreviousSourceBindings>
    | undefined;
  const target =
    input.kind === 'write'
      ? input.write.target
      : 'target' in input
        ? input.target
        : undefined;
  const previousDiagnostic = state.diagnostic;
  const caller = {
    blueprint: state.blueprint,
    sources: new StoreOverlay(sources),
    stepStartSources: sources,
    baseline: previousDiagnostic
      ? {
          ...baseline,
          ...previousDiagnostic,
          instancesBySlot:
            target && 'instance' in target
              ? baseline.instancesBySlot
              : undefined,
          fields:
            target && 'instance' in target
              ? baseline.fields
              : previousDiagnostic.fields,
        }
      : baseline,
    applied: writes,
    addressedWrites,
    load,
    refuseValue,
  } satisfies WriteStep;
  for (const write of prepared.writes)
    applyStepWrite(
      caller,
      write,
      createLineage([]),
      load !== undefined || prepared.installedValue,
    );
  caller.sources.flush((slot, source, extent) => sources.set(slot, source, extent));
  const writtenPaths = new Set(prepared.writtenPaths);
  const reactionPaths = new Set<string>();
  for (const { writtenPaths: applied } of writes)
    for (const path of applied) writtenPaths.add(path);
  const emission =
    captureInputEmission &&
    (input.kind === 'write' || input.kind === 'update') &&
    prepared.writes[0]
      ? readInputEmission(caller, prepared.writes[0].target)
      : undefined;
  const inputInstance =
    emission && target && 'instance' in target ? target.instance : undefined;
  let foreignReactionWrites: Map<string, boolean> | undefined;
  const automaticWrites = new Map<string, AutomaticWriteKind>();
  let recursiveError: SchemaFormError | undefined;
  let isCallerDepthRefused = false;

  if (
    writes.length === 0 &&
    !prepared.hasCallerSourceEdits &&
    (input.kind !== 'context' ||
      sameModelValue(input.context, state.context)) &&
    !prepared.load
  )
    return {
      kind: 'settled',
      checkpoint: 'final',
      published: state.diagnostic ?? state.baseline,
      reports: warnings,
      clearedInteractions: [],
      arrayResult: readArrayResult(state, prepared),
      ...(addressedWrites.size || emission
        ? { memberEffects: { writtenPaths, addressedWrites, emission } }
        : undefined),
    };

  const canonicalBindings = openCanonicalBindings(state, callerMemory);
  let sourceEdits = callerSources.edits;
  let sourceExtents = callerSources.extents;
  let keyEdits = canonicalBindings.keyEdits;
  const checkpointBaseline =
    canonicalBindings.hasInstalledCheckpoint && state.baseline === baselineAtEntry
      ? baseline
      : undefined;
  /** Record only a changed comparison key for a successor Solve. */
  const recordKeyEdit = (instance: InstanceId, key: DerivedKey | undefined) => {
    (keyEdits ??= new Map()).set(instance, key);
  };
  let first: FirstCheckpoint | undefined;
  let budget: BudgetFailure | undefined;
  let budgetPhase: 'solve' | 'default' | 'inject' | 'materialize' = 'solve';
  let diagnostic:
    | Extract<CommitInput, { kind: 'firstSolveFailed' }>['diagnostic']
    | undefined;
  let current: SolvedView | undefined;
  let callerProvenance: SolveInput['provenance'] | undefined;
  sources = new StoreOverlay(callerSources);
  for (;;) {
    const provenance = writes.map(
      ({
        path,
        suppliedPaths,
        suppliedValue,
        write: { mode },
        inheritedCounts,
      }) => ({
        path,
        suppliedPaths,
        suppliedValue,
        mode,
        inheritedCounts,
      }),
    );
    const result = solve({
      blueprint: state.blueprint,
      context,
      sources,
      canonicalBindings: {
        owner: canonicalBindings.owner,
        edits: sourceEdits,
        editExtents: sourceExtents,
        installedEdits: !current ? canonicalBindings.installedEdits : undefined,
        registerProjectionUndo: canonicalBindings.registerProjectionUndo,
        keyEdits,
        previous: current ?? checkpointBaseline,
        isModeChanged: current === undefined && canonicalBindings.previousMode !== automaticOff,
      },
      callerSources,
      candidates,
      memory,
      resolveSourceSlot: sourceSlot,
      previouslyLiveInstances: new MapKeys(previous.fields),
      ...(current?.terminalSources && {
        terminalSources: current.terminalSources,
      }),
      strategyOpenings,
      nextInstance,
      lineage: inheritedLineage,
      spentLineage: lineage,
      budgetLayer: chargeLedger.layer,
      writeBirths: createWriteBirths(writes),
      originVolumes: chargeLedger.volumes,
      load,
      refusedDefaults,
      invalidatedAncestors: writes
        .filter(({ invalidatesDescendants }) => invalidatesDescendants)
        .map(({ path }) => path),
      provenance,
      ...(callerProvenance && { callerProvenance }),
      disableAutomaticWrites: automaticOff,
      predicate: state.predicate,
    });
    keyEdits = undefined;
    recordEvaluations(failures, result.evaluations);
    recordRefusals(result.evaluations);
    if (result.kind === 'budget') {
      budget = result.failure;
      if (budget.kind === 'lineage') budgetPhase = 'materialize';
      diagnostic = result.diagnostic;
      break;
    }
    recursiveError = readRecursiveShapeError(
      writes,
      previous.fields,
      first ? undefined : prepared.recursiveInputRefusal,
    );
    isCallerDepthRefused = !first && recursiveError !== undefined;
    const checkpointPaths = first ? reactionPaths : writtenPaths;
    const advances = new StoreOverlay(sources);
    for (const { instance, key } of result.derivedAdvance)
      if (!sameModelValue(memory.get(instance)?.derivedKey, key, true))
        recordKeyEdit(instance, key);
    establishSolve(
      state,
      result,
      advances,
      memory,
      chargeLedger,
      inheritedLineage,
      candidates,
      (path) => checkpointPaths.add(joinPointer(path.map(String))),
    );
    const slots = result.view.instancesBySlot;
    advances.flush((slot, source, extent) => {
      sources.set(slot, source, extent);
      if (slots instanceof SlotBindings) slots.installSource(slot, source);
    });
    sourceEdits = advances.edits;
    sourceExtents = advances.extents;
    current = result.view;
    for (const opening of current.strategyOpenings ?? [])
      strategyOpenings.set(opening.source.slot, opening);
    const workingLoad = current.loadProtection ?? load;
    nextInstance = result.nextInstance;
    const newlyLive = newlyLiveByFields.get(current.fields);
    newlyLiveByFields.delete(current.fields);
    if (first) {
      for (const instance of newlyLive ?? current.fields.keys())
        if (!first.completed.has(instance) && (newlyLive || !previous.fields.has(instance)))
          completed.add(instance);
    } else {
      canonicalBindings.captureFirstProjection();
      callerProvenance = provenance;
      ({ first, sources, memory, completed } = captureFirstCheckpoint({
        sources,
        memory,
        completed,
        view: current,
        nextInstance,
        openings: strategyOpenings,
      }));
      first = { ...first, completed: new MapKeys(current.fields) };
    }
    previous = current;
    if (recursiveError) break;
    if (automaticOff) {
      for (;;) {
        const pending = selectDefault(current, baseline, marks, workingLoad);
        if (!pending) break;
        marks.add(pending.origin.rule.instance);
        keepDefaultMark(memory, pending.origin.rule.instance);
      }
      break;
    }
    writes = [];
    const readProtectionTypes =
      current.loadTypes &&
      createProtectionTypeReader(current.loadTypes, current.loadStrategies);
    const step = {
      blueprint: state.blueprint,
      sources: new StoreOverlay(sources),
      stepStartSources: sources,
      baseline: current,
      applied: writes,
      addressedWrites: reactionAddresses,
      load: workingLoad,
      readProtectionTypes,
      refuseValue,
    } satisfies WriteStep;
    /** Carry the installed advances and winning reaction writes into the next Solve. */
    const installReactionSources = () => {
      const journal = advances.edits.size === 0 ? step.sources : advances;
      step.sources.flush((slot, source, extent) => {
        sources.set(slot, source, extent);
        if (journal === advances) advances.set(slot, source, extent);
      });
      sourceEdits = journal.edits;
      sourceExtents = journal.extents;
    };
    const pending = selectDefault(current, baseline, marks, workingLoad);
    if (pending) {
      const { origin } = pending;
      if (pending.value === CYCLIC_INPUT && 'path' in pending.target) {
        refuseValue(joinPointer(pending.target.path.map(String)));
        refusedDefaults.add(origin.rule.instance);
        marks.add(origin.rule.instance);
        keepDefaultMark(memory, origin.rule.instance);
        const held = memory.get(origin.rule.instance);
        if (held?.derivedKey !== undefined) {
          memory.set(origin.rule.instance, { ...held, derivedKey: undefined });
          recordKeyEdit(origin.rule.instance, undefined);
        }
        continue;
      }
      applyStepWrite(step, pending, createLineage([]));
      if (writes.length > 0) {
        budget = chargeLineage(
          chargeLedger,
          [origin.rule],
          current,
          inheritedLineage,
        );
        if (budget) {
          budgetPhase = 'default';
          break;
        }
        installReactionSources();
        const charged = readCausalLineage(
          lineage,
          inheritedLineage,
          origin.rule,
        );
        writes = writes.map((write) => ({
          ...write,
          inheritedCounts: charged,
        }));
        marks.add(origin.rule.instance);
        keepDefaultMark(memory, origin.rule.instance);
        if (inputInstance !== undefined)
          foreignReactionWrites = collectForeignReactionWrites(
            writes,
            inputInstance,
            foreignReactionWrites,
          );
        for (const { path, writtenPaths: applied } of writes) {
          for (const address of applied) reactionPaths.add(address);
          recordLastAutomaticWrite(
            automaticWrites,
            joinPointer(path.map(String)),
            'default',
          );
        }
        if (workingLoad && readProtectionTypes) {
          const field = current.fields.get(origin.rule.instance);
          const template =
            field?.selectedTemplate ??
            (field && state.blueprint.nodes[field.template]);
          for (const { path } of writes) {
            let recorded = false;
            for (const [slot, opening] of strategyOpenings) {
              if (!isLoadScope(opening.load, path)) continue;
              const protectedLoad = recordDefaultProtection(
                opening.load,
                path,
                origin,
                template,
                readProtectionTypes,
              );
              strategyOpenings.set(slot, { ...opening, load: protectedLoad });
              recorded = true;
            }
            if (!recorded && load)
              load = recordDefaultProtection(
                load,
                path,
                origin,
                template,
                readProtectionTypes,
              );
          }
        }
        continue;
      }
    }
    const layer = collectInjects(seen, current, state.blueprint.root, step);
    budget = chargeLineage(
      chargeLedger,
      layer.firings,
      current,
      inheritedLineage,
    );
    if (budget) {
      budgetPhase = 'inject';
      break;
    }
    const returned = layer.collectWrites(
      (invoke, rule) => {
        let refusedPath: string | undefined;
        const result = runGuardedCallback(state, invoke, (path) => {
          if (refusedPath !== undefined) return;
          refusedPath = path;
          warnings.push({ kind: 'handlerWriteRefused', rule, path });
        });
        return { result, refusedPath };
      },
      (writes, rule, refusal) =>
        applyFiringWrites(
          step,
          writes,
          readCausalLineage(lineage, inheritedLineage, rule),
          refusal,
        ),
    );
    recordEvaluations(failures, returned.evaluations, current.fields);
    if (writes.length === 0) break;
    installReactionSources();
    if (inputInstance !== undefined)
      foreignReactionWrites = collectForeignReactionWrites(
        writes,
        inputInstance,
        foreignReactionWrites,
      );
    for (const { path, writtenPaths: applied } of writes) {
      for (const address of applied) reactionPaths.add(address);
      recordLastAutomaticWrite(
        automaticWrites,
        joinPointer(path.map(String)),
        'inject',
      );
    }
    seen = current;
  }

  const checkpoint =
    budget || isCallerDepthRefused
      ? first
        ? 'firstSolved'
        : 'callerOnly'
      : 'final';
  const chosen = budget
    ? first
    : current && {
        sources,
        memory,
        completed: new CompletedLifetimes(first?.completed ?? new Set(), completed),
        view: current,
        nextInstance,
        openings: strategyOpenings,
      };
  if (budget && first) canonicalBindings.useFirstProjection();
  let originalLayout =
    input.kind === 'write' ||
    input.kind === 'update' ||
    input.kind === 'context' ||
    (input.kind === 'array' && input.operation.kind === 'update')
      ? alignWrittenArrayOrigins(
          loadSnapshot,
          prepared.originalLayout,
          state.sources,
          chosen?.sources ?? callerSources,
          chosen?.view ?? diagnostic ?? baseline,
        )
      : prepared.originalLayout;
  const result = chosen
    ? commit(
        {
          kind: 'solved',
          checkpoint: budget ? 'firstSolved' : 'final',
          blueprint: state.blueprint,
          baseline,
          solved: chosen.view,
          completedLiveInstances: chosen.completed,
          memory: chosen.memory,
          sources: chosen.sources,
          ...(chosen.openings?.size && { strategyOpenings: chosen.openings }),
          callerSources,
          resolvers: services.resolvers,
          runResolver: (invoke) =>
            runGuardedCallback(state, invoke, (path) => {
              warnings.push({ kind: 'resolverWriteRefused', path });
            }),
          refuseValue,
          loadScopes:
            chosen.view.loadProtection?.scopes ?? prepared.load?.scopes ?? [],
          disableAutomaticWrites: automaticOff,
          unsetOnInactive: services.unsetOnInactive,
        },
        (changes) => {
          if (changes.kind === 'solved')
            for (const { source, endsArraySlots } of changes.sources)
              if (endsArraySlots)
                originalLayout = remapArrayOrigins(
                  loadSnapshot,
                  originalLayout,
                  source.path,
                  [],
                );
          previousSources = readPreviousSourceBindings(
            state.sources,
            chosen.sources,
            changes,
          );
          closeSettlement(state, changes, {
            ...chosen,
            context,
            loadSnapshot,
            originalLayout,
            services,
            recordInstalledSource: canonicalBindings.recordInstalledSource,
          });
          if (changes.kind === 'solved')
            canonicalBindings.keep(automaticOff, !budget);
        },
      )
    : commit(
        {
          kind: 'firstSolveFailed',
          diagnostic: diagnostic ?? baseline,
        },
        (changes) => {
          previousSources = readPreviousSourceBindings(
            state.sources,
            callerSources,
            changes,
          );
          closeSettlement(state, changes, {
            sources: callerSources,
            nextInstance: startingInstance,
            context,
            loadSnapshot,
            originalLayout,
            services,
            recordInstalledSource: canonicalBindings.recordDiagnosticSource,
          });
          canonicalBindings.keep(automaticOff, false, true);
        },
      );
  recordEvaluations(failures, result.evaluations);
  recordRefusals(result.evaluations);
  const reports: Extract<
    SettlementOutcome,
    { kind: 'settled' }
  >['reports'][number][] = [...failures.values()]
    .filter((evaluation) => evaluation !== undefined)
    .sort(compareDeclarationFailures)
    .map((evaluation) => ({ kind: 'declaration', evaluation }));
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
  if (recursiveError)
    reports.push({
      kind: 'recursiveShape',
      error: recursiveError,
    });
  if (checkpoint === 'final') {
    for (const path of reactionPaths) writtenPaths.add(path);
    for (const [path, coversChildren] of reactionAddresses)
      if (!addressedWrites.get(path)) addressedWrites.set(path, coversChildren);
  }
  return {
    kind: 'settled',
    checkpoint,
    reports: [...warnings, ...reports],
    published: result.published,
    clearedInteractions: result.clearedInteractions,
    arrayResult: readArrayResult(state, prepared),
    memberEffects: {
      writtenPaths,
      addressedWrites,
      previousSources,
      emission,
      foreignReactionWrites:
        checkpoint === 'final' ? foreignReactionWrites : undefined,
    },
    ...(checkpoint === 'final' &&
      automaticWrites.size > 0 && { automaticWrites }),
  };
}
