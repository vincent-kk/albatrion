import { captureReplayProperties } from './captureReplayProperties';
import type { ReplayProperties } from './captureReplayProperties';
import { encodeReplayData } from './encodeReplayData';
import { encodeReplayStructure } from './encodeReplayStructure';
import { freezeSealedView } from './freezeSealedView';
import type { ProxyFreezeCount } from './freezeSealedView';
import type { ReplayReferences } from './ReplayReferences';
import type {
  ReplayChoice,
  ReplayDetails,
  ReplayFrame,
  ReplayView,
} from './types';

/** Per-mounted-run state, armed only by the replay entry. */
export const replayObserver: {
  current?: {
    frames: ReplayFrame[];
    schemas: Map<object, number>;
    contexts: Map<object, number>;
    authored: WeakMap<object, number>;
    outcomes: ReplayProperties[];
    solves: ReplayProperties[];
    /** Per returned outcome: whether `published` is the view the operation entered with (`diagnostic ?? baseline`). */
    publishedIsPrevious: (boolean | undefined)[];
    /** Raw view, solved and outcome objects for the taint judge, in its own run. */
    internals?: (readonly [string, object | undefined])[];
    /** Receives the arguments of every compiled expression call and of the handler it returns, for the taint judge. */
    handlerCall?: (args: unknown[]) => void;
    /**
     * Present in the handed-out pass: each engine-compiled evaluation, its schema path, the data path of the occurrence
     * it ran for, its arguments and its result.
     */
    evaluation?: (site: string, occurrence: string | undefined, args: unknown[], result: unknown) => void;
    /** Present in the freeze check's own run: each solved view is frozen as its Solve seals it. */
    freezes?: ProxyFreezeCount;
    /** Receives every node the factory creates, in the handed-out observation pass. */
    created?: (node: { subscribe(listener: (event: unknown) => void): unknown }) => void;
    captured: WeakMap<object, ReplayProperties>;
    references: ReplayReferences;
    formulaCalls?: string[];
    heldFormulas?: string[];
    heldFormulaArgumentChanges?: string[];
    late?: {
      views: ReplayView[];
      outcomes: object[];
      // The view each outcome's Solve received, so published-is-previous is read when the late observer opens.
      previous: unknown[];
      edges: { previous: ReplayView; result: ReplayView | undefined; kind: string }[];
      stages: { stage: 'fill' | 'diagnostic'; view: ReplayView }[];
      readingStage?: Set<string>;
      borrowed: Set<string>;
      observedBorrowed: Set<string>;
    };
  };
} = {};

/**
 * Capture the view after its bindings are installed and before React consumes it.
 * @param view - Completed Solve with installed source bindings
 */
export function observeSolvedReplay(view: ReplayView): void {
  const observer = replayObserver.current;
  if (!observer) throw new Error('Replay observer is not armed');
  if (observer.late) { observer.late.views.push(view); return; }
  observer.internals?.push(['solved', view]);
  if (observer.freezes) freezeSealedView(view, observer.freezes);
  const captured = captureReplayProperties(
    view, observer.authored, observer.references,
  );
  observer.captured.set(view, captured);
  observer.solves.push(captured);
}

/**
 * Observe every operation return, including exits without a Solve.
 * @param outcome - Exact returned object to pass through
 * @param previous - The view the operation entered with, `state.diagnostic ?? state.baseline`, which delivery
 * compares `published` with to choose its path
 * @returns The original outcome
 */
export function observeReplayOutcome<T extends object>(outcome: T, previous: unknown): T {
  const observer = replayObserver.current;
  if (!observer) throw new Error('Replay observer is not armed');
  if (observer.late) { observer.late.outcomes.push(outcome); observer.late.previous.push(previous); return outcome; }
  observer.internals?.push(['outcome', outcome]);
  observer.publishedIsPrevious.push(
    'published' in outcome ? Reflect.get(outcome, 'published') === previous : undefined,
  );
  observer.outcomes.push(
    captureReplayProperties(
      outcome, observer.authored, observer.references,
    ),
  );
  return outcome;
}

/**
 * Record the interpreter and producer channels before settlement can advance.
 * @param stage - Named choice, fill, failure, or publication boundary
 * @param view - Reading visible to the interpreter at the boundary
 * @param choice - Pending proposal, when the boundary selected one
 * @param marks - Working default decisions already consumed by lifetime
 * @param ledger - Charges accumulated through the boundary
 * @param refusedDefaults - Lifetime keys refused by the operation
 * @param refusedDeclarations - Declaration keys refused by the operation
 * @param warnings - Warnings accumulated before publication
 * @param failures - Failures accumulated before publication
 * @param details - Optional checkpoint, load, and delivered report state
 */
export function observeReplay(
  stage: string,
  view: ReplayView | undefined,
  choice: ReplayChoice | undefined,
  marks: ReadonlySet<number>,
  ledger: unknown,
  refusedDefaults: ReadonlySet<number>,
  refusedDeclarations: ReadonlySet<string>,
  warnings: unknown,
  failures: unknown,
  details: ReplayDetails,
): void {
  const observer = replayObserver.current;
  if (!observer) throw new Error('Replay observer is not armed');
  if (observer.late) {
    if (view && stage === 'fill') observer.late.stages.push({ stage, view });
    if (view && stage === 'failed-solve') observer.late.stages.push({ stage: 'diagnostic', view });
    return;
  }
  const readings = view ? [...view.fields.values()] : [];
  const chosen = details.view ?? view;
  observer.internals?.push([`view ${stage}`, view], [`chosen view ${stage}`, details.view], [`choice ${stage}`, choice]);
  const producerReadings =
    chosen && chosen !== view ? [...chosen.fields.values()] : readings;
  const identity = (labels: Map<object, number>, object: object) => {
    const found = labels.get(object);
    if (found !== undefined) return found;
    const next = labels.size;
    labels.set(object, next);
    return next;
  };
  // Observed: the inject context is the authored handler's argument (invokeInject.ts:40), and it is the field's context.
  const attachments = (rules: ReplayView['injects']) =>
    rules && [
      encodeReplayStructure(rules),
      rules.map(({ context, rule }) => [
        identity(observer.contexts, context),
        context === chosen?.fields.get(rule.instance)?.context,
      ]),
    ];
  const value = (item: unknown) => encodeReplayStructure(item);
  observer.frames.push({
    stage,
    target: choice && {
      address: { ...choice.target, path: choice.target.path?.slice() },
      mode: choice.mode,
      slot: choice.origin.slot,
      rule: encodeReplayStructure(choice.origin.rule),
    },
    mark: [[...marks], details.installedMarks],
    readingValues: [
      value(view?.output),
      value(choice?.value),
      value(choice?.origin.initial),
      readings.map((field) => [
        value(field.value),
        value(field.localOutput),
        value(field.output),
        value(field.layoutSource),
        value(field.terminalSource?.value),
      ]),
    ],
    charge: encodeReplayStructure(ledger),
    refusal: [
      [...refusedDefaults],
      [...refusedDeclarations],
      choice?.origin.recursiveInputRefusal?.slice(),
    ],
    // By value: delivered reports are judged by identity in the handed-out errors channel.
    report: encodeReplayStructure([
      warnings,
      failures,
      details.budget,
      details.reports,
    ]),
    order: {
      checkpoint: details.checkpoint,
      // By value: the committed view holds the first checkpoint's fields and output. Which object holds them is
      // internal; a consumer sees the outputs, node properties and reports compared elsewhere.
      restoredFirst:
        details.first === undefined
          ? undefined
          : JSON.stringify(encodeReplayStructure([details.view?.output, [...(details.view?.fields.keys() ?? [])]])) ===
            JSON.stringify(encodeReplayStructure([details.first.output, [...details.first.fields.keys()]])),
      load: encodeReplayStructure(details.load),
      readings: readings.map((field) => [
        field.instance,
        field.parent,
        field.slot,
        field.template,
        field.path.slice(),
        field.rank.slice(),
        field.types.slice(),
        field.strategy,
        encodeReplayStructure(field.flags),
        field.isMisfit,
      ]),
    },
    injects: attachments(chosen?.injects),
    // By value: a reset is a boolean or an authored expression, which reads only the context's dataPath
    // (evaluateCommitPredicate.ts:26); no handler receives the reset context.
    resetInteraction: encodeReplayStructure(chosen?.resetInteraction),
    settings: producerReadings.map((field) => [
      Object.prototype.hasOwnProperty.call(field, 'settings'),
      encodeReplayStructure(field.settings),
    ]),
    // Observed: queueSchemaEvent.ts emits a schema event when the effective schema object changes.
    effectiveSchema: producerReadings.map((field) => [
      Object.prototype.hasOwnProperty.call(field, 'effectiveSchema'),
      encodeReplayData(field.effectiveSchema, (schema) =>
        identity(observer.schemas, schema),
      ),
    ]),
    selectedDeclarationIds: producerReadings.map((field) => [
      Object.prototype.hasOwnProperty.call(field, 'selectedDeclarationIds'),
      field.selectedDeclarationIds?.slice(),
    ]),
    defaultPlaces: encodeReplayStructure(chosen?.defaultPlaces),
    latentDefaultPlaces: encodeReplayStructure(chosen?.latentDefaultPlaces),
    defaultDependencies: encodeReplayStructure(chosen?.defaultDependencies),
    properties: chosen &&
      (observer.captured.get(chosen) ??
        captureReplayProperties(
          chosen, observer.authored, observer.references,
        )),
  });
}

/** Record only raw Solve references until the late observer opens them. */
export function observeLateSolve(
  previous: ReplayView,
  result: { kind: string; view?: ReplayView; diagnostic?: ReplayView },
): void {
  replayObserver.current?.late?.edges.push({
    previous, kind: result.kind, result: result.view ?? result.diagnostic,
  });
}

/**
 * Pass every node the factory creates to the handed-out observation pass, if one is armed.
 * @param node - The node just constructed
 * @returns The same node
 */
export function observeNodeCreated<T extends { subscribe(listener: (event: unknown) => void): unknown }>(node: T): T {
  replayObserver.current?.created?.(node);
  return node;
}

/** The data path of the occurrence whose compiled expression runs next, set by a call-site probe and taken once. */
let nextOccurrence: string | undefined;

/**
 * Name the occurrence the next compiled evaluation runs for. Loaded by buildDefaultReplay's call-site probes in both
 * engines, just before the call: a flag's or a commit predicate's host, a gate's host, a formula's field, a tuple
 * formula's group, an inject handler's dataPath.
 * @param path - The occurrence's own data path
 */
export function observeEvaluationOccurrence(path: string | undefined): void {
  nextOccurrence = path;
}

/**
 * Wrap an engine-compiled expression so the taint judge walks its arguments, and the handed-out pass records each
 * evaluation with its site and result; a handler it returns (a string `injectTo`) is wrapped the same way. Inert
 * unless a run arms `handlerCall` or `evaluation`.
 * @param evaluate - The compiled expression
 * @param site - The schema path the expression was compiled from
 * @returns A function that behaves as `evaluate`
 */
export function observeExpressionEvaluate(evaluate: (...args: unknown[]) => unknown, site: string) {
  return function (this: unknown, ...args: unknown[]): unknown {
    const observer = replayObserver.current;
    const occurrence = nextOccurrence;
    nextOccurrence = undefined;
    observer?.handlerCall?.(args);
    const result: unknown = Reflect.apply(evaluate, this, args);
    observer?.evaluation?.(site, occurrence, args, result);
    if ((!observer?.handlerCall && !observer?.evaluation) || typeof result !== 'function') return result;
    return function (this: unknown, ...inner: unknown[]): unknown {
      replayObserver.current?.handlerCall?.(inner);
      const returned: unknown = Reflect.apply(result, this, inner);
      replayObserver.current?.evaluation?.(`${site} handler`, occurrence, inner, returned);
      return returned;
    };
  };
}
