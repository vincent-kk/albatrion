import { clone } from '@winglet/common-utils/object';

import { OutsideReferenceError } from './OutsideReferenceError';
import { advanceDerived } from './advanceDerived';
import { alignLoadSnapshot } from './alignLoadSnapshot';
import { atOrBelow } from './atOrBelow';
import { chooseDefault } from './chooseDefault';
import { compileSchema } from './compileSchema';
import { copyWriteInput } from './copyWriteInput';
import { createSlot } from './createSlot';
import { editArray } from './editArray';
import { editLoadSnapshot } from './editLoadSnapshot';
import { expandVirtualWrite } from './expandVirtualWrite';
import { formContext } from './formContext';
import { indexReadings } from './indexReadings';
import { initialSources } from './initialSources';
import { inject } from './inject';
import type { ReactionWrite } from './inject';
import { isArrayTemplate } from './isArrayTemplate';
import { isRecord } from './isRecord';
import { keptSource } from './keptSource';
import { listFields } from './listFields';
import { mergeTargets } from './mergeTargets';
import { mergeValue } from './mergeValue';
import { permutation } from './permutation';
import { pointer } from './pointer';
import { project } from './project';
import type { Projection } from './project';
import { pruneCapacity } from './pruneCapacity';
import { reactionCharge } from './reactionCharge';
import { readResetValue } from './readResetValue';
import { resetInteractions } from './resetInteractions';
import { retire } from './retire';
import { same } from './same';
import type { Solved } from './solve';
import { solveLayout } from './solveLayout';
import { templateAtPath } from './templateAtPath';
import type { TraceListener } from './traceTypes';
import type {
  Call,
  DeclarationFailure,
  Field,
  Lineage,
  Operation,
  Reading,
  Result,
  Schema,
  Settlement,
  State,
  Switches,
  Write,
} from './types';
import { workingOutput } from './workingOutput';
import { writeSource } from './writeSource';

/**
 * Interpret one operation using only the authored schema and the explicit commit state.
 * @param schema - Form declarations in the step model subset.
 * @param previous - Prior commit whose context is retained by a reload with no explicit context.
 * @param operation - Caller write, ordered batch, array edit, reset, context change, or load.
 * @param switches - Diagnostic initial admission policy.
 * @param seed - Permutes only compatible Solve work and rule collection.
 * @param trace - Optional observation of the settled effects and reaction layers.
 * @returns Committed view and state, the handler log, and any budget error.
 */
export function step(
  schema: Schema,
  previous: State | undefined,
  operation: Operation,
  switches: Switches = {},
  seed = 0,
  trace?: TraceListener,
): Result {
  if (!('kind' in operation) || operation.kind !== 'batch')
    return settle(schema, previous, operation, switches, seed, trace);
  const [first] = operation.writes;
  if (operation.batchMode === 'composed' && first) {
    if (operation.writes.length === 1)
      return settle(schema, previous, first, switches, seed, trace);
    const writes = operation.writes.filter(
      (write): write is Extract<Settlement, Write> => !('kind' in write),
    );
    if (writes.length !== operation.writes.length)
      throw new OutsideReferenceError('composed batch: mixed operation kinds');
    const automatic =
      first.automatic ?? (previous?.disableAutomaticWrites ? 'off' : 'on');
    if (
      writes.some(
        (write) =>
          (write.automatic ??
            (previous?.disableAutomaticWrites ? 'off' : 'on')) !== automatic,
      )
    )
      throw new OutsideReferenceError(
        'composed batch: mixed automatic-write options',
      );
    return settle(
      schema,
      previous,
      { kind: 'composedBatch', writes, automatic },
      switches,
      seed,
      trace,
    );
  }
  const calls: Call[] = [];
  const errors: NonNullable<Result['error']>[] = [];
  const failures: NonNullable<Result['failures']> = [];
  const warnings: NonNullable<Result['warnings']> = [];
  const interactionResets: number[] = [];
  let result = previous
    ? {
        state: clone(previous),
        readings: previous.failedReadings ?? previous.committed,
        calls,
      }
    : undefined;
  for (const write of operation.writes) {
    const next = settle(schema, result?.state, write, switches, seed, trace);
    result = next;
    calls.push(...next.calls);
    if (next.error) errors.push(next.error);
    if (next.failures) failures.push(...next.failures);
    if (next.warnings) warnings.push(...next.warnings);
    if (next.interactionResets)
      interactionResets.push(...next.interactionResets);
  }
  if (!result) throw new OutsideReferenceError('batch: no form state');
  return {
    ...result,
    calls,
    ...(errors.length ? { error: errors.at(-1), errors } : {}),
    ...(failures.length ? { failures } : {}),
    ...(warnings.length ? { warnings } : {}),
    ...(interactionResets.length ? { interactionResets } : {}),
  };
}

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
function settle(
  schema: Schema,
  previous: State | undefined,
  operation:
    | Settlement
    | {
        kind: 'composedBatch';
        writes: readonly Write[];
        automatic: 'on' | 'off';
      },
  switches: Switches,
  seed: number,
  trace?: TraceListener,
): Result {
  const template = compileSchema(schema);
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
  let loadSnapshot = isLoad
    ? copyWriteInput(operation.value, template)
    : baseline?.loadSnapshot;
  const resetPath =
    'kind' in operation && operation.kind === 'reset'
      ? pointer('', operation.path)
      : undefined;
  let nextInstance = previous?.nextInstance ?? 0;
  /**
   * Allocate a fresh occurrence identity from operation-owned state.
   * @returns Identity distinct from every earlier occurrence in this history.
   */
  const allocate = () => nextInstance++;
  const sources = baseline
    ? structuredClone(baseline.sources)
    : createSlot(template, allocate, new Map());
  const start =
    resetPath === undefined
      ? (baseline?.committed ?? new Map<string, Reading>())
      : new Map(
          [...(baseline?.committed ?? [])].filter(
            ([path]) => !atOrBelow(resetPath, path),
          ),
        );
  const startByInstance = indexReadings(start);
  const memory: State['memory'] = baseline
    ? clone(baseline.memory)
    : { keys: new Map(), marks: new Set() };
  const calls: Call[] = [];
  const failures = new Map<string, DeclarationFailure>();
  const counts = new Map<string, number>();
  const refreshed = new Set<number>();
  let fields = listFields(template, sources);
  const resetTarget =
    resetPath === undefined
      ? undefined
      : fields.find(({ path }) => path === resetPath);
  const resetValue = resetTarget
    ? readResetValue(resetTarget, loadSnapshot)
    : undefined;
  const loadInitial = isLoad
    ? initialSources(template, loadSnapshot)
    : resetPath === undefined
      ? undefined
      : initialSources(template, resetValue, resetPath);
  const snapshotCounts = new Map(
    fields
      .filter((field) => isArrayTemplate(field.template))
      .map(({ slot }) => [slot.id, slot.itemCount ?? 0]),
  );
  let prior = startByInstance;
  let previousGates = baseline?.gateDecisions;
  let seen = prior;
  let whole = new Set<string>();
  let current: Solved | undefined;
  let lineage: Lineage = new Map();

  const kind = 'kind' in operation ? operation.kind : undefined;
  let isEffective: boolean;
  let warnsDetached = false;
  if (!('kind' in operation)) isEffective = apply([operation], 'caller');
  else if (operation.kind === 'composedBatch')
    isEffective = apply(operation.writes, 'caller');
  else if (operation.kind === 'load')
    isEffective = apply([{ path: '', value: loadSnapshot }], 'load');
  else if (operation.kind === 'context')
    isEffective = !same(baseline?.context ?? {}, context);
  else if (operation.kind === 'setHeld') {
    const target = [...start].find(
      ([, reading]) =>
        reading.isLive && reading.instance === operation.instance,
    );
    warnsDetached = target === undefined;
    isEffective =
      target !== undefined &&
      apply([{ path: target[0], value: operation.value }], 'caller');
  } else if (operation.kind === 'update') {
    const path = pointer('', operation.path);
    const currentValue = (baseline?.failedReadings ?? start).get(path)?.value;
    isEffective = apply(
      [{ path, value: operation.update(structuredClone(currentValue)) }],
      'caller',
    );
  } else if (resetPath !== undefined) {
    if (!resetTarget || !baseline?.committed.get(resetPath)?.isLive)
      throw new OutsideReferenceError('reset: missing live field ' + resetPath);
    for (const { path, slot } of fields) {
      if (!atOrBelow(resetPath, path)) continue;
      memory.keys.delete(slot.id);
      memory.marks.delete(slot.id);
    }
    isEffective = apply([{ path: resetPath, value: resetValue }], 'reset');
  } else if (
    operation.kind === 'push' ||
    operation.kind === 'insert' ||
    operation.kind === 'remove'
  ) {
    const path = pointer('', operation.path);
    const array = fields.find((field) => field.path === path);
    const root = fields[0];
    if (!array || !root) throw new OutsideReferenceError(operation.kind);
    const previousCount = Math.max(
      array.slot.itemCount ?? 0,
      array.template.prefixItems?.length ?? 0,
    );
    const edit =
      operation.kind === 'remove'
        ? operation
        : {
            ...operation,
            value: copyWriteInput(operation.value, array.template.items),
          };
    isEffective = editArray(root, array, edit, {
      before: start,
      allocate,
      lineage: new Map(),
    });
    if (isEffective) {
      loadSnapshot = editLoadSnapshot(
        template,
        loadSnapshot,
        array,
        edit,
        previousCount,
      );
      snapshotCounts.set(array.slot.id, array.slot.itemCount ?? 0);
    }
    fields = listFields(template, sources);
  } else throw new OutsideReferenceError(String(kind));
  if (!isEffective && baseline)
    return {
      state: clone(baseline),
      readings: structuredClone(baseline.failedReadings ?? start),
      calls,
      ...(warnsDetached ? { warnings: ['detached-write'] } : {}),
    };
  const callerSources = structuredClone(sources);
  const caller = new Map(
    listFields(template, callerSources).map((field) => [
      field.slot.id,
      field.slot,
    ]),
  );
  const callerNext = nextInstance;
  const first = runSolve();
  if (first.error) {
    refreshSources(template, callerSources, first.projection.readings, false);
    const state = {
      sources: callerSources,
      nextInstance: callerNext,
      memory:
        resetPath === undefined || !baseline ? memory : clone(baseline.memory),
      committed: baseline?.committed ?? new Map<string, Reading>(),
      gateDecisions: previousGates,
      failedReadings: first.projection.readings,
      context,
      loadSnapshot: alignedSnapshot(callerSources, first.projection.readings),
      disableAutomaticWrites,
    };
    return {
      state,
      readings: first.projection.readings,
      calls,
      error: first.error,
      ...failureReports(),
    };
  }
  const firstState: State = clone({
    sources,
    nextInstance,
    memory,
    committed: first.projection.readings,
    gateDecisions: previousGates,
    context,
    loadSnapshot: alignedSnapshot(sources, first.projection.readings),
    disableAutomaticWrites,
  });

  let last = first;
  for (;;) {
    let choice = chooseNextDefault(last);
    while (choice) {
      const { field, orderPeers } = choice;
      memory.marks.add(field.slot.id);
      if (automatic === 'off') {
        choice = chooseNextDefault(last);
        continue;
      }
      const selected = last.projection.selected.get(field.slot.id);
      const value = selected?.defaultValue;
      const declaration = selected?.defaultOrder ?? field.template.order;
      const charge = reactionCharge(field, declaration, counts);
      if (charge.count > 50)
        return fallback({ kind: 'default', members: [charge.member] });
      const load = loadInitial?.covers(field.path) ? loadInitial : undefined;
      const supplied = load?.defaultEntries(field.path, value);
      const input = load
        ? load.defaultWrite(field.path, supplied, keptSource(field.slot, true))
        : value;
      const write = {
        path: field.path,
        value: input,
        declaration,
        source: field.path,
        lineage: charge.spend(),
      };
      if (apply([write], 'default')) {
        load?.recordDefault(field.path, supplied);
        trace?.({ kind: 'default', path: field.path, orderPeers });
        last = runSolve();
        if (last.error) return fallback(last.error);
      }
      choice = chooseNextDefault(last);
    }
    if (automatic === 'off') break;
    const callStart = calls.length;
    const layer = inject(fields, last.projection, {
      seen,
      counts,
      calls,
      context,
      recordFailure,
      recordSuccess: clearFailure,
      shuffle: seed === 0 ? undefined : shuffle,
    });
    if (layer.error) return fallback(layer.error);
    const appliedAtLoad: ReactionWrite[] | undefined =
      loadInitial && trace ? [] : undefined;
    const changed = apply(layer.writes, 'inject', appliedAtLoad);
    if (trace && calls.length > callStart)
      trace({
        kind: 'inject',
        calls: calls.slice(callStart),
        writes: layer.writes,
        appliedAtLoad,
      });
    if (!changed) break;
    seen = indexReadings(last.projection.readings);
    last = runSolve();
    if (last.error) return fallback(last.error);
  }

  retire(
    fields,
    last.projection,
    startByInstance,
    caller,
    memory,
    allocate,
    automatic,
    baseline,
    switches.inactiveResolvers,
  );
  pruneCapacity(listFields(template, sources));
  const committed = last.projection.readings;
  for (const [path, reading] of project(
    listFields(template, sources),
    last.effects,
  ).readings)
    if (!committed.has(path)) committed.set(path, reading);
  refreshSources(template, sources, committed);
  const state = {
    sources,
    nextInstance,
    memory,
    committed,
    gateDecisions: previousGates,
    context,
    loadSnapshot: alignedSnapshot(sources, committed),
    disableAutomaticWrites,
  };
  return settleInteractions(
    { state, readings: committed, calls, ...failureReports() },
    last.projection,
  );

  /**
   * Record the latest failing evaluation of a declaration occurrence.
   * @param failure - The exception and its authored location.
   */
  function recordFailure(failure: DeclarationFailure): void {
    failures.set(failureKey(failure.instance, failure.schemaPath), failure);
  }

  /**
   * Clear the report after a successful evaluation in this operation.
   * @param instance - Lifetime identity of the evaluated field.
   * @param schemaPath - Authored location of the evaluated declaration.
   */
  function clearFailure(instance: number, schemaPath: string): void {
    failures.delete(failureKey(instance, schemaPath));
  }

  /**
   * Publish operation-local reports in declaration order.
   * @returns Reports when an evaluated declaration threw.
   */
  function failureReports(): Pick<Result, 'failures'> {
    return failures.size === 0
      ? {}
      : {
          failures: [...failures.values()].sort(
            (a, b) =>
              a.declaration - b.declaration ||
              a.path.localeCompare(b.path) ||
              a.schemaPath.localeCompare(b.schemaPath),
          ),
        };
  }

  /**
   * Publish only the interaction effects of the chosen commit.
   * @param result - Chosen stored and solved state.
   * @param projection - Its selected runtime rules.
   * @returns The commit with any interaction clears for the edge.
   */
  function settleInteractions(result: Result, projection: Projection): Result {
    const interactionResets = resetInteractions(
      listFields(template, result.state.sources),
      projection,
      result.state,
      startByInstance,
      loadInitial?.covers,
    );
    return interactionResets.length ? { ...result, interactionResets } : result;
  }

  /**
   * Choose among current candidates while following intervening possible defaults.
   * @param solved - Snapshot that supplies current liveness and selections.
   * @returns The next default and its text-order peers.
   */
  function chooseNextDefault(solved: Solved) {
    const pending = pendingDefaults(
      fields,
      solved,
      startByInstance,
      memory.marks,
      loadInitial?.covers,
    );
    const candidates = pending.filter(({ path, slot }) => {
      const reading = solved.projection.readings.get(path);
      if (!reading?.isLive) return false;
      const value = solved.projection.selected.get(slot.id)?.defaultValue;
      if (value === undefined) return false;
      if (!loadInitial?.covers(path)) return !same(reading.output, value);
      const supplied = loadInitial.defaultEntries(path, value);
      return (
        supplied !== undefined &&
        !same(
          reading.output,
          loadInitial.defaultWrite(path, supplied, keptSource(slot, true)),
        )
      );
    });
    return chooseDefault(fields, candidates, pending);
  }

  /**
   * Preserve loaded data during a load and align ordinary resizes.
   * @param root - Sources at a success or a rollback checkpoint.
   * @param readings - Liveness as observed at that checkpoint.
   * @returns Snapshot with the current initialized array positions.
   */
  function alignedSnapshot(
    root: State['sources'],
    readings: Map<string, Reading>,
  ) {
    return loadInitial
      ? loadSnapshot
      : alignLoadSnapshot(
          template,
          loadSnapshot,
          snapshotCounts,
          listFields(template, root),
          readings,
        );
  }

  /**
   * Solve the current layout and advance derived memory on success.
   * @returns Result of state-type computation before any change-type effects.
   */
  function runSolve(): Solved {
    fields = listFields(template, sources);
    const solved = solveLayout(
      template,
      sources,
      {
        previous: prior,
        previousGates,
        recordFailure,
        recordSuccess: clearFailure,
        keys: memory.keys,
        whole,
        context,
        loadInitial,
        automatic,
        shuffle,
        undecidedDirectStartsLive: switches.undecidedDirectStartsLive,
        trace,
      },
      allocate,
      lineage,
    );
    if (solved.error) return solved;
    fields = listFields(template, sources);
    for (const field of fields) {
      const reading = solved.projection.readings.get(field.path);
      const initial = startByInstance.get(field.slot.instance);
      if (
        reading?.isLive &&
        initial &&
        !initial.isLive &&
        !refreshed.has(field.slot.id)
      ) {
        refreshed.add(field.slot.id);
        reading.instance = field.slot.instance = allocate();
        field.slot.lineage = new Map(lineage);
      }
    }
    prior = indexReadings(solved.projection.readings);
    previousGates = solved.gateDecisions;
    advanceDerived(
      fields,
      solved.projection,
      memory,
      allocate,
      lineage,
      automatic,
    );
    pruneCapacity(fields);
    fields = listFields(template, sources);
    refreshSources(template, sources, solved.projection.readings);
    whole = new Set();
    current = solved;
    return solved;
  }

  /**
   * Apply eligible writes in serial order, updating the comparison view between them.
   * @param writes - Caller/default input or ordered handler emissions.
   * @param origin - Write policy for this batch.
   * @param appliedAtLoad - Collect effective writes after load protection and equality checks.
   * @returns Whether any effective write opened another Solve.
   */
  function apply(
    writes: readonly (Write | ReactionWrite)[],
    origin: 'caller' | 'load' | 'default' | 'inject' | 'reset',
    appliedAtLoad?: ReactionWrite[],
  ): boolean {
    if (writes.length === 0) return false;
    const before = current?.projection.readings ?? start;
    const presented = current ? before : (baseline?.failedReadings ?? before);
    const working = workingOutput(template, presented.get('')?.output);
    const layer =
      origin === 'inject'
        ? new Map(
            listFields(template, structuredClone(sources)).map((field) => [
              field.slot.id,
              field.slot,
            ]),
          )
        : undefined;
    let changed = false;
    lineage = new Map();
    for (const write of writes.flatMap((entry) =>
      expandVirtualWrite(template, entry),
    )) {
      const path = pointer('', write.path);
      const output = working.read(path);
      const input = copyWriteInput(write.value, templateAtPath(template, path));
      const value =
        origin === 'inject' && loadInitial
          ? loadInitial.fill(path, input)
          : input;
      if (origin === 'inject' && value === undefined) continue;
      const isMerge = 'merge' in write && write.merge === true;
      const next = isMerge ? mergeValue(output, value) : value;
      if (origin !== 'reset' && same(output, next)) {
        const unapplied =
          !current && baseline?.failedReadings
            ? fields.find((field) => field.path === path)
            : undefined;
        if (!unapplied) continue;
        const raw = keptSource(unapplied.slot, true);
        if (same(raw, isMerge ? mergeValue(raw, value) : value)) continue;
      }
      const targets = isMerge ? mergeTargets(path, value) : [path];
      const patch = isMerge ? workingOutput(template, value) : undefined;
      for (const target of targets) {
        const field = fields.find((field) => field.path === target);
        const replacement = patch
          ? patch.read(target.slice(path.length))
          : next;
        if (
          origin !== 'load' &&
          (origin === 'reset' ||
            !same(presented.get(target)?.output, replacement)) &&
          (!field ||
            field.template.properties.size > 0 ||
            isArrayTemplate(field.template))
        )
          whole.add(target);
      }
      const inherited =
        'lineage' in write ? write.lineage : new Map<number, number>();
      for (const [rule, count] of inherited)
        lineage.set(rule, Math.max(lineage.get(rule) ?? 0, count));
      writeSource(
        sources,
        template,
        { path, value: structuredClone(value) },
        {
          before,
          allocate,
          layer,
          defaultMode:
            origin === 'default'
              ? loadInitial?.covers(path)
                ? 'initial'
                : 'fill'
              : undefined,
          isMerge,
          lineage: inherited,
        },
      );
      if (appliedAtLoad && 'lineage' in write)
        appliedAtLoad.push({ ...write, value });
      changed = true;
      fields = listFields(template, sources);
      working.write(path, next);
    }
    return changed;
  }

  /**
   * Discard all post-caller settlement writes, retaining diagnostic calls.
   * @param error - Budget exhaustion reported in a later step.
   * @returns The first solved state and the operation's diagnostics.
   */
  function fallback(error: NonNullable<Result['error']>): Result {
    return settleInteractions(
      { state: firstState, readings: firstState.committed, calls, error, ...failureReports() },
      first.projection,
    );
  }
}

/**
 * Address the report shared by successive evaluations of one declaration.
 * @param instance - Lifetime identity of the evaluated field.
 * @param schemaPath - Authored location of the evaluated declaration.
 * @returns A key for the operation-local reports.
 */
function failureKey(instance: number, schemaPath: string): string {
  return JSON.stringify([instance, schemaPath]);
}

/**
 * Find fields that can still receive a default if their selector admits one.
 * @param fields - All fields of the current Solve.
 * @param solved - Solved liveness, values and selected defaults.
 * @param start - Last committed readings indexed by instance.
 * @param marks - Defaults already taken in this lifetime.
 * @param loadCovers - Whether a partial compound can still receive default entries.
 * @returns Empty unmarked fields in layout order, including latent candidates.
 */
function pendingDefaults(
  fields: Field[],
  solved: Solved,
  start: Map<number, Reading>,
  marks: Set<number>,
  loadCovers?: (path: string) => boolean,
): Field[] {
  return fields.filter((field) => {
    const reading = solved.projection.readings.get(field.path);
    const computed = solved.projection.computed.get(field.slot.id);
    const value =
      field.template.properties.size > 0 ||
      field.template.base.types?.includes('object') ||
      (!isArrayTemplate(field.template) &&
        field.template.base.types?.includes('array'))
        ? computed
          ? computed.value
          : solved.projection.base.get(field.slot.id)
        : isArrayTemplate(field.template) &&
            solved.projection.base.get(field.slot.id) === undefined &&
            Array.isArray(reading?.value) &&
            reading.value.length === 0
          ? computed?.value
          : reading?.value;
    return (
      (value === undefined ||
        (loadCovers?.(field.path) &&
          (isRecord(value) || Array.isArray(value)))) &&
      !start.get(field.slot.instance)?.isLive &&
      !marks.has(field.slot.id)
    );
  });
}

/**
 * Publish kept sources without changing the final Solve's observation channels.
 * @param template - Structural schema.
 * @param root - Committed source tree.
 * @param readings - Snapshot whose kept-source view needs updating.
 * @param prune - Whether a path removed from storage leaves the snapshot.
 */
function refreshSources(
  template: Parameters<typeof listFields>[0],
  root: State['sources'],
  readings: Map<string, Reading>,
  prune = true,
): void {
  const sources = new Map(
    listFields(template, root).map((field) => [field.path, field.slot]),
  );
  for (const [path, reading] of readings) {
    const slot = sources.get(path);
    if (slot) reading.keptSource = keptSource(slot);
    else if (prune) readings.delete(path);
    else reading.keptSource = undefined;
  }
}
