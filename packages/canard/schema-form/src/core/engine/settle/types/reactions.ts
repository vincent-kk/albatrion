import type { RuleInstance } from './address';
import type { DeclarationEvaluation } from './settlementFailure';
import type { SolvedBaseline, SolvedView } from './solvedState';
import type { LoadProtection } from './sourceState';
import type { Write } from './write';

/** One finished layer's normalized returns, in merge order. */
export interface InjectReturns {
  /** Defined entries only. Values remain independent of all handler arguments. */
  readonly writes: readonly (Write & {
    readonly origin: { readonly kind: 'inject' };
  })[];
  /** Outcome of each handler, even where it returns no entries. */
  readonly evaluations: readonly DeclarationEvaluation[];
}

/** Firing set determined before invocation, so the operation can charge the full layer. */
export interface InjectLayer {
  /** All budget keys for the layer, in deterministic order. */
  readonly firings: readonly RuleInstance[];
  /**
   * Invoke the charged layer once, isolating arguments per handler.
   * @returns Defined writes in merge order and per-occurrence evaluation outcomes.
   */
  readonly collectWrites: () => InjectReturns;
}

/**
 * Select one effective default, returning its mark and budget key through its origin.
 * @param view - Complete current solution, with default places and dependencies
 * @param baseline - Last successful commit of the mount
 * @param defaultMarks - Slots whose eligibility has already been consumed in this operation
 * @param installedPositions - Array-position slots inside the installed extent at entry
 * @param load - Current load scopes and protected places, if any
 * @returns The next effective fill write, or undefined when no candidate is ready
 * @remarks An ineffective fill stays pending for dependency ordering, is excluded
 * from candidacy and leaves no mark. Add ancestor edges to Solve's prerequisites
 * and follow their closure only through pending places.
 */
export type SelectDefault = (
  view: SolvedView,
  baseline: SolvedBaseline,
  defaultMarks: ReadonlySet<string>,
  installedPositions: ReadonlySet<string>,
  load?: LoadProtection,
) => (Write & { readonly origin: { readonly kind: 'default' } }) | undefined;

/**
 * Plan a layer whose handlers share one immutable observation.
 * @param seen - Layer's previous observation, scoped to the empty baseline on load
 * @param view - Complete current solution with every fit default already taken
 * @returns A firing set to charge before invoking the layer
 * @remarks "Handler mutations cannot change form readings" attempts to mutate
 * argument values, schemas, context and callable expandos, then compares the
 * form, earlier readings and the next handler's inputs. "Handler public writes
 * are refused" invokes a public write during the layer and checks the warning,
 * unchanged sources and absence of a nested settlement. Isolate argument data
 * and expose callable leaves through per-invocation delegates.
 */
export type CollectInjects = (
  seen: SolvedBaseline,
  view: SolvedView,
) => InjectLayer;
