import { captureReplayProperties } from './captureReplayProperties';
import type { ReplayProperties } from './captureReplayProperties';
import { encodeReplayData } from './encodeReplayData';
import { freezeSealedView } from './freezeSealedView';
import type { ProxyFreezeCount } from './freezeSealedView';
import type { ReplayBoundaryIdentity } from './recordReplayBoundaryIdentity';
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
    identities: WeakMap<object, number>;
    next: number;
    schemas: Map<object, number>;
    contexts: Map<object, number>;
    authored: WeakMap<object, number>;
    compiled: Map<object, number>;
    outcomes: ReplayProperties[];
    solves: ReplayProperties[];
    /** Per returned outcome: whether `published` is the view the operation entered with (`diagnostic ?? baseline`). */
    publishedIsPrevious: (boolean | undefined)[];
    /** Raw view, solved and outcome objects for the taint judge, in its own run. */
    internals?: (readonly [string, object | undefined])[];
    /** Receives the blueprint and fallback-context identities at their producers. */
    boundaryIdentity?: (role: ReplayBoundaryIdentity, value: object) => void;
    /** Records each model producer return in the taint replay. */
    modelValue?: (producer: string, value: unknown, anchor?: string) => void;
    /** Receives each compiled expression's or returned handler's arguments in the taint replay. */
    handlerCall?: (args: unknown[]) => void;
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
    view, observer.authored, observer.compiled, observer.references, 'structural',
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
  if (observer.late) { observer.late.outcomes.push(outcome); return outcome; }
  observer.internals?.push(['outcome', outcome]);
  observer.publishedIsPrevious.push(
    'published' in outcome ? Reflect.get(outcome, 'published') === previous : undefined,
  );
  observer.outcomes.push(
    captureReplayProperties(
      outcome, observer.authored, observer.compiled, observer.references, 'structural',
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
  const attachments = (rules: ReplayView['injects']) =>
    rules && [
      encodeReplayData(rules),
      rules.map(({ context, rule }) => [
        identity(observer.contexts, context),
        context === chosen?.fields.get(rule.instance)?.context,
      ]),
    ];
  const seen = new Map<object, number>();
  const value = (item: unknown) =>
    encodeReplayData(
      item,
      (reference) => {
        const known = observer.identities.get(reference);
        if (known !== undefined) return known;
        const next = observer.next++;
        observer.identities.set(reference, next);
        return next;
      },
      seen,
    );
  observer.frames.push({
    stage,
    target: choice && {
      address: { ...choice.target, path: choice.target.path?.slice() },
      mode: choice.mode,
      slot: choice.origin.slot,
      rule: encodeReplayData(choice.origin.rule),
    },
    mark: [[...marks], details.installedMarks],
    alias: [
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
    charge: encodeReplayData(ledger),
    refusal: [
      [...refusedDefaults],
      [...refusedDeclarations],
      choice?.origin.recursiveInputRefusal?.slice(),
    ],
    report: encodeReplayData([
      warnings,
      failures,
      details.budget,
      details.reports,
    ]),
    order: {
      checkpoint: details.checkpoint,
      restoredFirst:
        details.first === undefined
          ? undefined
          : details.view === details.first,
      load: encodeReplayData(details.load),
      readings: readings.map((field) => [
        field.instance,
        field.parent,
        field.slot,
        field.template,
        field.path.slice(),
        field.rank.slice(),
        field.types.slice(),
        field.strategy,
        encodeReplayData(field.flags),
        field.isMisfit,
      ]),
    },
    injects: attachments(chosen?.injects),
    resetInteraction: attachments(chosen?.resetInteraction),
    settings: producerReadings.map((field) => [
      Object.prototype.hasOwnProperty.call(field, 'settings'),
      encodeReplayData(field.settings),
    ]),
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
    defaultPlaces: encodeReplayData(chosen?.defaultPlaces),
    latentDefaultPlaces: encodeReplayData(chosen?.latentDefaultPlaces),
    defaultDependencies: encodeReplayData(chosen?.defaultDependencies),
    properties: chosen &&
      (observer.captured.get(chosen) ??
        captureReplayProperties(
          chosen, observer.authored, observer.compiled, observer.references, 'structural',
        )),
  });
}

/** Record only raw Solve identities until the late observer opens them. */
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

/**
 * Wrap a compiled string control so the taint judge walks its arguments, and the arguments of a handler it
 * returns (a string `injectTo`). Inert unless the judge's run arms `handlerCall`.
 * @param evaluate - The compiled expression
 * @returns A function that behaves as `evaluate`
 */
export function observeExpressionEvaluate(evaluate: (...args: unknown[]) => unknown) {
  return function (this: unknown, ...args: unknown[]): unknown {
    const handlerCall = replayObserver.current?.handlerCall;
    handlerCall?.(args);
    const result: unknown = Reflect.apply(evaluate, this, args);
    if (!handlerCall || typeof result !== 'function') return result;
    return function (this: unknown, ...inner: unknown[]): unknown {
      replayObserver.current?.handlerCall?.(inner);
      return Reflect.apply(result, this, inner);
    };
  };
}
