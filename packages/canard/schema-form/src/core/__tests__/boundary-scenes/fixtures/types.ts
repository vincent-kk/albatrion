import type { BlueprintSchema, Validator } from '../../../engine';

/**
 * How one scene runs its steps.
 * - `sequential`: every step is a separate public call.
 * - `batch`: the steps from the first step that is not a `note` up to a `close` step, or to the end, run inside one `root.batch`; the steps after `close` run one after the other.
 * - `fresh`: a new form loads the sources the sequential run ends with; only path probes are read.
 */
export type SceneMode = 'sequential' | 'batch' | 'fresh';

/**
 * Readings of one run, keyed by probe token. A reading taken at a `note` step is keyed `<label>: <token>`.
 * The node probes (`value`, `output`, `types`, `source`, `errors`, `schema.<keyword>`) read {@link ABSENT} when no node is at the path.
 */
export type Observation = Readonly<Record<string, unknown>>;

/** The exact readings of every mode a scene lists. */
export type ModeObservations = Readonly<
  Partial<Record<SceneMode, Observation>>
>;

/** Reading of a node probe whose path has no node, and of `detached <name>` whose held reference has no node. */
export const ABSENT = '(absent)';

/**
 * One public operation of a scene, applied to the node at a JSON Pointer of the root.
 * A step that throws is recorded under the `thrown` probe and the run continues.
 */
export type SceneStep =
  /** `setValue`, as Merge when `merge` is set; `hidden` adds non-enumerable own keys. */
  | {
      set: string;
      value: unknown;
      merge?: true;
      hidden?: Readonly<Record<string, unknown>>;
    }
  /** `setValue` with an updater that appends `value` to the array it receives; the received value is read by `updater`. */
  | { append: string; value: unknown }
  /** An input-origin write, as a bound input delivers it. */
  | { input: string; value: unknown }
  /** `push` on an array node. */
  | { push: string; value: unknown }
  /** `remove` on an array node at `index`, which may be out of range. */
  | { remove: string; index: number }
  /** `resetSubtree` on the node. */
  | { reset: string }
  /** A form reload with a new load snapshot. */
  | { reload: unknown }
  /** A context change of the form. */
  | { context: Readonly<Record<string, unknown>> }
  /** `setValue` through a reference taken right after the load (see `BoundarySceneBase.hold`). */
  | { setHeld: string; value: unknown }
  /** Run the form validation and wait for it (needs `BoundarySceneBase.validates`). */
  | { validate: true }
  /** In `batch` mode, close the batch here so the later steps run after it; ignored in the other modes. */
  | { close: true }
  /** Read every probe now, keyed `<label>: <token>`; the `refresh` probes then start over. */
  | { note: string };

/**
 * Shared fields of a boundary scene: what is run and what is read.
 * Probe tokens (`<path>` is a JSON Pointer, `<name>` a held reference):
 * `value <path>`, `output <path>` (the node's `outputValue`), `types <path>` (effective type list), `source <path>`, `schema.<keyword> <path>`,
 * `inactive <path>` (retained inactive values at the path), `find <path>` (whether `find` returns a node),
 * `errors <path>` (schema paths of the node's validation errors), `refresh <path>` (whether the node received a
 * Refresh since the load or the last `note`), `detached <name>`,
 * `log` (values the schema callbacks received after the load), `updater` (values `append` updaters received),
 * `thrown` (`<where> <code or message>` of thrown errors), `reports` (`<level> <code> <origin>` of every
 * delivered record), `status` and `budget` (the root diagnostics), `names <path>` (whether the details of the last
 * thrown error name the path), `iterations` (the root diagnostics' passes of an exceeded budget),
 * `participants` (the authored declarations and node paths named in the last budget error).
 */
export interface BoundarySceneBase {
  /** Stable `<area>/<what-it-guards>`; never reused for another scene. */
  id: string;
  /** What reported the scene, in one line. */
  origin: string;
  /** The authored schema; a function receives the log that the `log` probe reads. */
  schema:
    | BlueprintSchema
    | ((log: (value: unknown) => void) => BlueprintSchema);
  /** The load snapshot of the mount. */
  load: unknown;
  /** The form context at the mount. */
  context?: Readonly<Record<string, unknown>>;
  /** Mount with validation on request. */
  validates?: true;
  /** Validator for scenes that depend on issue normalization from a shipped plugin. */
  validator?: Validator;
  /** References taken right after the load, by name. */
  hold?: Readonly<Record<string, string>>;
  /** The public operations of the scene, in order (see {@link SceneStep}). */
  steps: readonly SceneStep[];
  /** Probe tokens (listed above), read at every `note` step and at the end. */
  probes: readonly string[];
  /** Modes the scene runs in; `fresh` only where no documented class of difference applies. */
  modes: readonly SceneMode[];
}

/**
 * A boundary scene: a place where two features meet and a wrong result was once observed.
 * Exactly one state applies:
 * - `expected`: the correct result; every mode must read `expected`, or its `decided` entry exactly when there is one.
 * - `known`: each mode pins its readings explicitly while some differ from the common target;
 *   `difference` names the remaining distinction. Removing it turns the scene into `expected`.
 * - `open`: the correct result is not decided; every mode must read its `pinned` entry exactly.
 * The ledger test lists the ids of each state, so a change of state shows in review.
 */
export type BoundaryScene = BoundarySceneBase &
  (
    | {
        /** Marks the scene as decided: every mode reads `expected`. */
        state: 'expected';
        /** The correct readings, keyed by probe token. */
        expected: Observation;
        /**
         * The readings of each mode where a decision replaced the rule behind `expected`: rules read the form of the wave
         * before, and a default is given once. `expected` stays, because the step reference is compared with it.
         */
        decided?: ModeObservations;
      }
    | {
        /** Every mode reads its `known` entry exactly. */
        state: 'known';
        /** The correct readings, keyed by probe token. */
        expected: Observation;
        /** The exact readings pinned for each mode. */
        known: ModeObservations;
        /** One sentence naming how the readings differ from `expected`. */
        difference: string;
      }
    | {
        /** Marks the scene as undecided: every mode reads its `pinned` entry. */
        state: 'open';
        /** The exact readings of each mode today. */
        pinned: ModeObservations;
        /** Why the correct result is not decided. */
        reason: string;
      }
  );
