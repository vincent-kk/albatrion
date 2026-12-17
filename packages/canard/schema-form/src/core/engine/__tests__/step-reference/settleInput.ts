import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { OutsideReferenceError } from './OutsideReferenceError';
import { admitChargeLayer } from './admitChargeLayer';
import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
import { atOrBelow } from './atOrBelow';
import { compileSchema } from './compileSchema';
import { copyMemory } from './copyMemory';
import { copySources } from './copySources';
import { copyState } from './copyState';
import { createLineage } from './createLineage';
import { createSlot } from './createSlot';
import { editArray } from './editArray';
import { fieldAtPath } from './fieldAtPath';
import { formContext } from './formContext';
import { indexReadings } from './indexReadings';
import { initialSources } from './initialSources';
import { inject } from './inject';
import type { ReactionWrite } from './inject';
import { isArrayTemplate } from './isArrayTemplate';
import { keptSource } from './keptSource';
import { listFields } from './listFields';
import { permutation } from './permutation';
import { pointer } from './pointer';
import { project } from './project';
import { readOriginAddress } from './readOriginAddress';
import { readResetValue } from './readResetValue';
import { replaceOwnSource } from './replaceOwnSource';
import { retire } from './retire';
import { installTerminalSources } from './retire/installTerminalSources';
import { same } from './same';
import { selectedContainer } from './selectedContainer';
import type { SettlementWork } from './settleInput/SettlementWork';
import { alignArrayOrigins } from './settleInput/alignArrayOrigins';
import { applyInputWrites } from './settleInput/applyInputWrites';
import { chooseNextDefault } from './settleInput/chooseNextDefault';
import { clearLineages } from './settleInput/clearLineages';
import {
  CYCLIC_WRITE_INPUT,
  copyWriteInput,
} from './settleInput/copyWriteInput';
import { createFailureTracker } from './settleInput/createFailureTracker';
import { locateFailure } from './settleInput/createFailureTracker/locateFailure';
import { expandVirtualWrite } from './settleInput/expandVirtualWrite';
import { finishInteractionCommit } from './settleInput/finishInteractionCommit';
import { hasTerminalAncestor } from './settleInput/hasTerminalAncestor';
import type { OpeningSource } from './settleInput/openingSource';
import { publishSuspendedReadings } from './settleInput/publishSuspendedReadings';
import { readCommittedCallbacks } from './settleInput/readCommittedCallbacks';
import { readDepartureSettings } from './settleInput/readDepartureSettings';
import { readWorkingBaseline } from './settleInput/readWorkingBaseline';
import { refreshSources } from './settleInput/refreshSources';
import { resizeArrayOrigins } from './settleInput/resizeArrayOrigins';
import { solveInputLayout } from './settleInput/solveInputLayout';
import type { CandidatePosition } from './settleInput/solveOccurrenceLayout/candidatePosition';
import { readSuppliedSource } from './settleInput/solveOccurrenceLayout/readSuppliedSource';
import { terminalArrayValue } from './settleInput/terminalArrayValue';
import type { TraceListener } from './traceTypes';
import type {
  ArrayEdit,
  BudgetLedger,
  Call,
  Reading,
  Result,
  Schema,
  Settlement,
  Slot,
  State,
  Switches,
} from './types';

/**
 * Settle and commit a single input before delivering its edge.
 * @param schema - Form declarations in the step model subset.
 * @param previous - State at the call site.
 * @param operation - One input, including a load or structural edit.
 * @param switches - Diagnostic initial admission policy.
 * @param seed - Permutes compatible Solve work and rule collection.
 * @param trace - Optional observation of reaction layers.
 * @returns Committed state, calls, and any settlement error.
 */
export function settleInput(
  schema: Schema,
  previous: State | undefined,
  operation: Settlement,
  switches: Switches,
  seed: number,
  trace?: TraceListener,
): Result {
  const hasHeldTarget =
    'kind' in operation &&
    (operation.kind === 'setHeld' || operation.kind === 'resetHeld');
  const heldPath =
    hasHeldTarget && previous
      ? [...previous.committed].find(
          ([, reading]) =>
            reading.isLive && reading.instance === operation.instance,
        )?.[0]
      : undefined;
  if (hasHeldTarget && heldPath === undefined && previous)
    return unchangedResult(previous, true);

  const resetsSubtree =
    'kind' in operation &&
    (operation.kind === 'reset' || operation.kind === 'resetHeld');
  const resetPath = resetsSubtree
    ? operation.kind === 'reset'
      ? pointer('', operation.path)
      : heldPath
    : undefined;
  if (resetsSubtree) {
    if (!previous) throw new OutsideReferenceError('reset: no form state');
    if (resetPath === undefined || !previous.committed.get(resetPath)?.isLive)
      return unchangedResult(previous);
  }

  const verdict = previous
    ? previous.terminalMount?.verdict
    : switches.terminalVerdict;
  const verdicts = new Map(previous?.terminalMount?.byPath);
  const terminalMount = verdict && { verdict, byPath: verdicts };
  const template = compileSchema(
    schema,
    switches.conditionProvider,
    verdict &&
      ((declaration, path) => {
        let detected = verdicts.get(path);
        if (detected === undefined) {
          detected = verdict(declaration, path);
          verdicts.set(path, detected);
        }
        return detected;
      }),
  );
  if (
    template.hasTerminals &&
    previous &&
    (!('kind' in operation) || operation.kind === 'update') &&
    hasTerminalAncestor(
      template,
      pointer('', operation.path),
      previous.committed,
    )
  )
    return unchangedResult(previous);
  const shuffle = permutation(seed);
  const isLoad = 'kind' in operation && operation.kind === 'load';
  const disableAutomaticWrites =
    (isLoad ? operation.disableAutomaticWrites : undefined) ??
    previous?.disableAutomaticWrites;
  const automatic =
    operation.automatic ?? (disableAutomaticWrites ? 'off' : 'on');
  const context =
    'kind' in operation && operation.kind === 'context'
      ? formContext(operation.value)
      : isLoad && operation.context !== undefined
        ? formContext(operation.context)
        : (previous?.context ?? {});
  const baseline = isLoad ? undefined : previous;
  const copiedLoad = isLoad
    ? copyWriteInput(operation.value, template)
    : baseline?.loadSnapshot;
  const loadSnapshot =
    copiedLoad === CYCLIC_WRITE_INPUT ? undefined : copiedLoad;
  const arrayOrigins = new Map(baseline?.arrayOrigins);
  const resetTargets =
    resetPath === undefined
      ? undefined
      : expandVirtualWrite(
          template,
          { path: resetPath, value: undefined },
          baseline?.committed,
        );
  let nextInstance = baseline?.nextInstance ?? 0;
  /**
   * Allocate a fresh occurrence identity from operation-owned state.
   * @returns Identity distinct from every earlier occurrence in this history.
   */
  const allocate = () => nextInstance++;
  const sources = baseline
    ? copySources(baseline.sources)
    : createSlot(
        template,
        allocate,
        createLineage([]),
        undefined,
        undefined,
        'all',
      );
  const start =
    resetTargets === undefined
      ? (baseline?.committed ?? new Map<string, Reading>())
      : new Map(
          [...(baseline?.committed ?? [])].filter(
            ([path]) =>
              !resetTargets.some((target) => atOrBelow(target.path, path)),
          ),
        );
  const startByInstance = indexReadings(start);
  const memory: State['memory'] = baseline
    ? copyMemory(baseline.memory)
    : { keys: new Map(), marks: new Set() };
  const calls: Call[] = [];
  const failureTracker = createFailureTracker((failure, target) => {
    const fields = listFields(
      template,
      failure.kind === 'inactive' && baseline ? baseline.sources : sources,
    );
    return locateFailure(fields, failure, target);
  });
  const { recordFailure, clearFailure } = failureTracker;
  const counts: BudgetLedger = new Map();
  const refusedDefaults = new Set<number>();
  const refreshed = new Set<number>();
  const work: SettlementWork = {
    fields: listFields(template, sources),
    prior: startByInstance,
    liveDuringSolve: new Set(),
    whole: new Set(),
    supplied: new WeakMap(),
    callerSupplied: new WeakMap(),
    lineage: createLineage([]),
  };
  const shadowed = new Set(
    work.fields
      .filter(
        ({ path, slot }) =>
          start.has(path) && !startByInstance.has(slot.instance),
      )
      .map(({ slot }) => slot.id),
  );
  const resetWrites = resetTargets?.map(({ path }) => {
    const target = fieldAtPath(
      work.fields,
      path,
      baseline?.committed.get(path),
    );
    return {
      path,
      value: target && readResetValue(target, loadSnapshot, arrayOrigins),
      originAddress: target && readOriginAddress(target),
    };
  });
  for (const { originAddress } of resetWrites ?? []) {
    if (originAddress === undefined) continue;
    for (const address of arrayOrigins.keys())
      if (atOrBelow(originAddress, address)) arrayOrigins.delete(address);
  }
  const loadWrites = isLoad ? [{ path: '', value: loadSnapshot }] : undefined;
  const initialWrites = loadWrites ?? resetWrites;
  const openings = template.hasTerminals
    ? new Map<number, OpeningSource>()
    : undefined;
  const loadInitial =
    initialWrites || openings
      ? initialSources(template, initialWrites ?? [], openings)
      : undefined;
  const previousArrays = new Map(
    work.fields
      .filter((field) => isArrayTemplate(field.template))
      .map(({ slot }) => [
        slot.id,
        {
          // decisions.md: “The length of an array is the array's”.
          count: slot.itemCount,
          instance: startByInstance.get(slot.instance)?.isLive
            ? slot.instance
            : undefined,
        },
      ]),
  );
  let seen = startByInstance;
  const writeContext = {
    template,
    sources,
    start,
    failedReadings: baseline?.failedReadings,
    loadInitial,
    allocate,
  };
  const layoutContext = {
    template,
    sources,
    startByInstance,
    shadowed,
    refreshed,
    positions: new WeakMap<Slot, CandidatePosition>(),
    memory,
    allocate,
    counts,
    automatic,
    openings,
    solveContext: {
      keys: memory.keys,
      refusedDefaults,
      recordFailure,
      clearFailure,
      context,
      loadInitial,
      automatic,
      shuffle,
      undecidedDirectStartsLive: switches.undecidedDirectStartsLive,
      trace,
      flagRegister: new Map(baseline?.flagRegister),
    },
  };

  const kind = 'kind' in operation ? operation.kind : undefined;
  let isEffective: boolean;
  if (!('kind' in operation))
    isEffective = applyInputWrites(work, writeContext, [operation], 'caller');
  else if (loadWrites)
    isEffective = applyInputWrites(work, writeContext, loadWrites, 'load');
  else if (operation.kind === 'context')
    isEffective = !same(baseline?.context ?? {}, context);
  else if (operation.kind === 'setHeld') {
    isEffective =
      heldPath !== undefined &&
      applyInputWrites(
        work,
        writeContext,
        [{ path: heldPath, value: operation.value }],
        'caller',
      );
  } else if (operation.kind === 'update') {
    const path = pointer('', operation.path);
    const currentValue = (baseline?.failedReadings ?? start).get(path)?.value;
    isEffective = applyInputWrites(
      work,
      writeContext,
      [{ path, value: operation.update(copyWriteInput(currentValue)) }],
      'caller',
    );
  } else if (resetWrites) {
    for (const { path, slot } of work.fields) {
      if (!loadInitial?.covers(path)) continue;
      replaceOwnSource(slot, undefined);
      memory.keys.delete(slot.id);
      memory.marks.delete(slot.id);
    }
    isEffective = applyInputWrites(work, writeContext, resetWrites, 'reset');
  } else if (
    operation.kind === 'push' ||
    operation.kind === 'insert' ||
    operation.kind === 'remove' ||
    operation.kind === 'pop' ||
    operation.kind === 'clear' ||
    operation.kind === 'updateItem'
  ) {
    const path = pointer('', operation.path);
    const array = fieldAtPath(work.fields, path, start.get(path));
    const root = work.fields[0];
    if (!array || !root) throw new OutsideReferenceError(operation.kind);
    const reading = (baseline?.failedReadings ?? start).get(path);
    if (reading?.isLive && !reading.types.includes('array')) {
      const method =
        operation.kind === 'updateItem' ? 'update' : operation.kind;
      throw new SchemaFormError(
        FormErrorCode.ArrayMethodOnNonArray,
        `Cannot ${method} non-array node at ${path}`,
        { path, method },
      );
    }
    // decisions.md: “The length of an array is the array's”.
    const extent = array.slot.itemCount ?? 0;
    const inserted =
      operation.kind === 'push' || operation.kind === 'insert'
        ? copyWriteInput(
            operation.value,
            arrayItemTemplate(
              array.template,
              operation.kind === 'insert' ? operation.index : extent,
            ),
          )
        : undefined;
    if (inserted === CYCLIC_WRITE_INPUT) {
      isEffective = false;
    } else if (array.template.isTerminal || array.slot.isOpaque) {
      const types = start.get(path)?.types ?? array.template.base.types;
      if (selectedContainer(types) !== 'array')
        throw new OutsideReferenceError(operation.kind);
      const value = terminalArrayValue(
        array.slot.raw,
        operation.kind === 'push' || operation.kind === 'insert'
          ? { ...operation, value: inserted }
          : operation,
      );
      isEffective =
        value !== undefined &&
        applyInputWrites(work, writeContext, [{ path, value }], 'caller');
    } else if (operation.kind === 'clear') {
      isEffective =
        extent > 0 &&
        applyInputWrites(work, writeContext, [{ path, value: [] }], 'caller');
    } else if (operation.kind === 'updateItem') {
      const { index, value } = operation;
      isEffective =
        Number.isInteger(index) &&
        index >= 0 &&
        index < extent &&
        applyInputWrites(
          work,
          writeContext,
          [{ path: append(path, String(index)), value }],
          'caller',
        );
    } else {
      const edit: ArrayEdit =
        operation.kind === 'pop'
          ? { kind: 'remove', path, index: extent - 1 }
          : operation.kind === 'remove'
            ? operation
            : { ...operation, value: inserted };
      const previousCount = editArray(
        root,
        array,
        edit,
        {
          before: start,
          allocate,
          lineage: createLineage([]),
          supplied: work.supplied,
        },
        (id) => {
          memory.keys.delete(id);
          memory.marks.delete(id);
        },
      );
      isEffective = previousCount !== undefined;
      if (previousCount !== undefined) {
        const positions: (number | undefined)[] = Array.from(
          { length: previousCount },
          (_, index) => index,
        );
        if (edit.kind === 'remove') positions.splice(edit.index, 1);
        else
          positions.splice(
            edit.kind === 'push' ? previousCount : edit.index,
            0,
            undefined,
          );
        alignArrayOrigins(
          arrayOrigins,
          loadSnapshot,
          array,
          positions,
          edit.kind === 'remove' ? undefined : edit.value,
        );
        previousArrays.set(array.slot.id, {
          count: array.slot.itemCount,
          instance: array.slot.instance,
        });
      }
      work.fields = listFields(template, sources);
    }
  } else throw new OutsideReferenceError(String(kind));
  if (!isEffective && baseline) return unchangedResult(baseline);
  for (const { slot } of work.fields)
    if (work.supplied.has(slot))
      work.callerSupplied.set(slot, readSuppliedSource(slot, work.supplied));
  const callerSources = copySources(sources);
  const callerNext = nextInstance;
  const first = solveInputLayout(work, layoutContext);
  if (first.error) {
    refreshSources(template, callerSources, first.projection.readings, false);
    publishSuspendedReadings(first.projection.readings, baseline);
    const state = {
      ...(terminalMount && { terminalMount }),
      sources: callerSources,
      nextInstance: callerNext,
      memory: baseline ? copyMemory(baseline.memory) : memory,
      committed: baseline?.committed ?? new Map<string, Reading>(),
      committedCallbacks: baseline?.committedCallbacks,
      departureSettings: baseline?.departureSettings,
      failedReadings: first.projection.readings,
      context,
      // A failed Solve publishes no solution, so the register stays the last completed Solve's (D140).
      ...(baseline?.flagRegister && { flagRegister: baseline.flagRegister }),
      loadSnapshot,
      arrayOrigins: initialWrites
        ? arrayOrigins
        : resizeArrayOrigins(
            template,
            loadSnapshot,
            arrayOrigins,
            previousArrays,
            callerSources,
            first.projection.readings,
          ),
      disableAutomaticWrites,
    };
    return {
      state,
      readings: first.projection.readings,
      calls,
      error: first.error,
      ...failureTracker.reports(),
    };
  }
  const firstState = copyState({
    ...(terminalMount && { terminalMount }),
    sources,
    nextInstance,
    memory,
    committed: first.projection.readings,
    committedCallbacks: readCommittedCallbacks(
      work.fields,
      first.projection,
      context,
    ),
    departureSettings: readDepartureSettings(work.fields, first.projection),
    context,
    ...(first.flagEntries && { flagRegister: first.flagEntries }),
    loadSnapshot,
    arrayOrigins: initialWrites
      ? arrayOrigins
      : resizeArrayOrigins(
          template,
          loadSnapshot,
          arrayOrigins,
          previousArrays,
          sources,
          first.projection.readings,
          openings,
        ),
    disableAutomaticWrites,
  });

  installTerminalSources(
    listFields(template, firstState.sources),
    first.projection,
    firstState.memory,
  );
  const checkpoint = {
    state: firstState,
    readings: firstState.committed,
    calls,
  };
  const firstLoadCovers = loadInitial?.forReadings(
    first.projection.readings,
  ).covers;
  let last = first;
  for (;;) {
    let choice = chooseNextDefault(
      work.fields,
      last,
      startByInstance,
      memory.marks,
      loadInitial,
    );
    while (choice) {
      const { field, orderPeers } = choice;
      memory.marks.add(field.slot.id);
      if (automatic === 'off') {
        choice = chooseNextDefault(
          work.fields,
          last,
          startByInstance,
          memory.marks,
          loadInitial,
        );
        continue;
      }
      const selected = last.projection.selected.get(field.slot.id);
      const value = copyWriteInput(selected?.defaultValue, field.template);
      if (value === CYCLIC_WRITE_INPUT) {
        refusedDefaults.add(field.slot.id);
        memory.keys.delete(field.slot.id);
        last = solveInputLayout(work, layoutContext);
        if (last.error) return fallback(last.error);
        choice = chooseNextDefault(
          work.fields,
          last,
          startByInstance,
          memory.marks,
          loadInitial,
        );
        continue;
      }
      const declaration = selected?.defaultOrder ?? field.template.order;
      const request = {
        owner: field,
        declaration,
        authoredPath: selected?.defaultPath,
      };
      const admission = admitChargeLayer([request], counts);
      if (admission.members)
        return fallback({ kind: 'default', members: admission.members });
      const charge = admission.accepted.get(request);
      if (!charge) throw new Error('Admitted default is missing its charge');
      const initial = loadInitial?.forReadings(last.projection.readings);
      const load = initial?.covers(field.path) ? initial : undefined;
      const supplied = load?.defaultEntries(field.path, value);
      const input = load
        ? load.defaultWrite(field.path, supplied, keptSource(field.slot, true))
        : value;
      const write = {
        path: field.path,
        value: input,
        declaration,
        source: field.path,
        lineage: charge.lineage,
      };
      if (applyInputWrites(work, writeContext, [write], 'default')) {
        load?.recordDefault(field.path, supplied);
        trace?.({ kind: 'default', path: field.path, orderPeers });
        last = solveInputLayout(work, layoutContext);
        if (last.error) return fallback(last.error);
      }
      choice = chooseNextDefault(
        work.fields,
        last,
        startByInstance,
        memory.marks,
        loadInitial,
      );
    }
    if (automatic === 'off') break;
    const callStart = calls.length;
    const layer = inject(work.fields, last.projection, {
      seen,
      counts,
      calls,
      context,
      origin: isLoad ? 'load' : 'write',
      recordFailure,
      clearFailure,
      shuffle: seed === 0 ? undefined : shuffle,
    });
    if (layer.error) return fallback(layer.error);
    const appliedAtLoad: ReactionWrite[] | undefined =
      (initialWrites || openings?.size) && trace ? [] : undefined;
    const changed = applyInputWrites(
      work,
      writeContext,
      layer.writes,
      'inject',
      appliedAtLoad,
    );
    if (trace && calls.length > callStart)
      trace({
        kind: 'inject',
        calls: calls.slice(callStart),
        writes: layer.writes,
        appliedAtLoad,
      });
    if (!changed) break;
    seen = readWorkingBaseline(work.fields, last.projection, seen);
    last = solveInputLayout(work, layoutContext);
    if (last.error) return fallback(last.error);
  }

  // decisions.md: “The length of an array is the array's”. Reset originals
  // follow the intersection of the membership before and after departure.
  const departureExtents = new Map(
    work.fields
      .filter(({ template }) => isArrayTemplate(template))
      .map((field) => [
        field,
        field.slot.itemCount ??
          (Array.isArray(field.slot.raw) ? field.slot.raw.length : 0),
      ]),
  );
  const departedArrays = retire(
    work.fields,
    last.projection,
    startByInstance,
    work.liveDuringSolve,
    callerSources,
    memory,
    allocate,
    automatic,
    baseline,
    switches,
    recordFailure,
  );
  for (const array of departedArrays) {
    const { slot } = array;
    const length =
      slot.itemCount ?? (Array.isArray(slot.raw) ? slot.raw.length : 0);
    const previousLength = departureExtents.get(array) ?? 0;
    alignArrayOrigins(
      arrayOrigins,
      loadSnapshot,
      array,
      Array.from({ length }, (_, index) =>
        index < previousLength ? index : undefined,
      ),
    );
  }
  clearLineages(sources);
  const committed = last.projection.readings;
  const fields = listFields(template, sources);
  const committedSlots = new Set(fields.map(({ slot }) => slot.instance));
  for (const [path, reading] of project(fields, last.effects).readings) {
    const previous = committed.get(path);
    // DEFINITION.md TRANSITION 3: a reused address can contain a fresh member.
    if (!previous || !committedSlots.has(previous.instance))
      committed.set(path, reading);
  }
  refreshSources(template, sources, committed);
  const state = {
    ...(terminalMount && { terminalMount }),
    sources,
    nextInstance,
    memory,
    committed,
    committedCallbacks: readCommittedCallbacks(
      work.fields,
      last.projection,
      context,
    ),
    departureSettings: readDepartureSettings(work.fields, last.projection),
    context,
    ...(last.flagEntries && { flagRegister: last.flagEntries }),
    loadSnapshot,
    arrayOrigins: initialWrites
      ? arrayOrigins
      : resizeArrayOrigins(
          template,
          loadSnapshot,
          arrayOrigins,
          previousArrays,
          sources,
          committed,
          openings,
        ),
    disableAutomaticWrites,
  };
  return finishInteractionCommit(
    template,
    { state, readings: committed, calls },
    last.projection,
    startByInstance,
    failureTracker,
    loadInitial?.forReadings(last.projection.readings).covers,
  );

  /**
   * Discard all post-caller settlement writes, retaining diagnostic calls.
   * @param error - Budget exhaustion reported in a later step.
   * @returns The first solved state and the operation's diagnostics.
   */
  function fallback(error: NonNullable<Result['error']>): Result {
    clearLineages(firstState.sources);
    return finishInteractionCommit(
      template,
      {
        ...checkpoint,
        state: { ...firstState, ...(terminalMount && { terminalMount }) },
        error,
      },
      first.projection,
      startByInstance,
      failureTracker,
      firstLoadCovers,
    );
  }
}

/**
 * Preserve the public boundary when an input has no effect.
 * @param state - Incoming successful commit and any published recovery readings.
 * @param detached - Whether the input addressed a missing held lifetime.
 * @returns An independent result with no calls or effects.
 */
function unchangedResult(state: State, detached = false): Result {
  const copied = copyState(state);
  return {
    state: copied,
    readings: copied.failedReadings ?? copied.committed,
    calls: [],
    ...(detached ? { warnings: ['detached-write'] } : {}),
  };
}
