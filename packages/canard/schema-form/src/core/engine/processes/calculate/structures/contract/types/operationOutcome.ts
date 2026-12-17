/**
 * What one operation published: the lists a publisher installs without reading the engine's state.
 * @module
 */
import type { InteractionPair, OccurrenceRef } from './calculator';
import type { EdgeInput } from './graphInput';
import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

/** An address that may hold no live field. */
export interface Place {
  /** Data address. */
  readonly path: string;
  /** The candidate edge; tells apart two folds at one path. */
  readonly edge: EdgeInput;
  /** The lifetime at the address; present whenever the host is live, since a failure's identity keeps the host lifetime. */
  readonly ref?: OccurrenceRef;
}

/** The result of one operation. */
export type OperationOutcome =
  | {
      /**
       * A write or an array verb whose target is a ref of an ended lifetime; nothing is written and the caller reports
       * `DETACHED_NODE_WRITE` (MODEL.md:86, last sentence).
       */
      readonly kind: 'refused';
      /** The ended lifetime. */
      readonly ref: OccurrenceRef;
      /** Its last address. */
      readonly path: string;
    }
  | {
      /** A virtual group value of the wrong shape, thrown to the caller. */
      readonly kind: 'invalid';
      /** The group's address. */
      readonly path: string;
      /** The group's member count. */
      readonly expected: number;
      /** The value given. */
      readonly received: unknown;
    }
  | SettledOutcome;

/** One source change. */
export interface SourceChange {
  /** The lifetime whose `source` or `extras` differs from its last published source (`undefined` for an arrival). */
  readonly ref: OccurrenceRef;
  /**
   * In precedence order: `automatic` when an automatic write installed the source at or above the address;
   * `addressed` when the lifetime is the operation's target; `automatic` when a formula is selected for it;
   * absent otherwise.
   */
  readonly attribution?: 'addressed' | 'automatic';
}

/** One misfit notice. */
export interface MisfitNotice {
  /** A misfit lifetime that was not misfit before or lies inside the operation's load scope. */
  readonly ref: OccurrenceRef;
  /** `fill`: a default wrote the address here; `load`; `write`: the address was written here; `gate`: otherwise. */
  readonly origin: 'fill' | 'load' | 'write' | 'gate';
}

/**
 * Everything one operation published. Every list entry is complete in itself; no list is derived from another.
 * `arrivals`, `sourceChanges`, `misfitNotices` and `reports` can name lifetimes absent at the previous boundary.
 * Every other list names lifetimes that existed there. Read each arrival's initial entries with `readInactiveEntries`;
 * `inactiveChanges` lists changes for continuing live lifetimes. Install `arrivals` in list order (parent before child)
 * and then each other list in its own order. A lifetime is in at most one of `arrivals`, `departures` and `relocations`.
 */
export interface SettledOutcome {
  /** Settled. */
  readonly kind: 'settled';
  /**
   * Which checkpoint the readings show; `none`: no reading, layout or stored value differs. The commit number
   * advances when this is not `none` or `reports` holds anything other than `valueRefused`.
   */
  readonly boundary: 'none' | 'final' | 'firstSolved' | 'callerOnly';
  /** Lifetimes whose interaction state a reset invalidates; `state` also drops shape memos. Absent at `callerOnly`. */
  readonly interactionResets?: {
    /** The reset's reach. */
    readonly scope: 'subtree' | 'form';
    /** The scope's subtree in the previous layout, breadth-first; for `state`, then every kept lifetime. */
    readonly refs: readonly OccurrenceRef[];
  };
  /**
   * Lifetimes that ended, with the load original each had. List each previously live departure once, walking the
   * previous child layout in preorder from the outermost departing roots. Ending kept lifetimes follow, oldest
   * suspension first (product `settle/publish/utils/record/publishRecordReadings.ts:66-93`;
   * `relocateRetiredRecords.ts:8`). A departing lifetime is never in `relocations`: when its parent continues at
   * another address, its record follows the parent's (`relocateRetiredRecords.ts:4-9`); inside a departing parent it
   * keeps its address.
   */
  readonly departures: readonly {
    /** The ended lifetime. */
    readonly ref: OccurrenceRef;
    /** The load original at the address it had at the previous boundary, before the operation moved any item (`retirePublishedChild.ts:12, 29-33`). */
    readonly original: ModelValue;
  }[];
  /** Lifetimes that stopped being live and are kept (a budget checkpoint). */
  readonly suspensions: readonly OccurrenceRef[];
  /**
   * Lifetimes that began, parent before child, in new-layout order: an item a verb adds comes with its live subtree. A
   * consumer needs the order to create a parent's record before its children's.
   */
  readonly arrivals: readonly OccurrenceRef[];
  /** Kept lifetimes that are live again, in new-layout order. */
  readonly resumptions: readonly OccurrenceRef[];
  /** Lifetimes a whole load continued at their place, delivered as entering, in new-layout order. */
  readonly reloads: readonly OccurrenceRef[];
  /**
   * Continuing lifetimes whose address differs, with the address each had: after an insert or a remove, every item after
   * the edited position and every lifetime below those items (MODEL.md:86; product `publishRecordReadings.ts:140-152`
   * `pathChanges`). An address change alone does not put a lifetime in `readingChanges`. No order: a consumer treats it
   * as a set, since each entry carries its previous address and `read(ref).segments` the current one.
   */
  readonly relocations: readonly {
    /** The moved lifetime. */
    readonly ref: OccurrenceRef;
    /** Its address at the previous boundary. */
    readonly previousSegments: readonly (string | number)[];
  }[];
  /** Continuing live lifetimes of which some `Reading` member other than `segments` differs by identity (`Object.is`), in new-layout order. */
  readonly readingChanges: readonly OccurrenceRef[];
  /** Lifetimes whose `readInactiveEntries` differs. */
  readonly inactiveChanges: readonly OccurrenceRef[];
  /** Lifetimes whose `source` or `extras` differs. No order: a consumer treats it as a set. */
  readonly sourceChanges: readonly SourceChange[];
  /** Lifetimes whose stored interaction pair the operation rewrote, with the pair. */
  readonly interactionClears: readonly (InteractionPair & {
    /** The rewritten lifetime. */
    readonly ref: OccurrenceRef;
  })[];
  /** Misfit notices in new-layout order. */
  readonly misfitNotices: readonly MisfitNotice[];
  /** Addresses written, exact, in execution order. */
  readonly touches: readonly Touch[];
  /** Warnings and failures in delivery order. */
  readonly reports: readonly Report[];
  /** The value an input-origin write showed. */
  readonly emission?: { readonly value: unknown };
  /**
   * The result of an array verb, present on every settled outcome of an `array` input and absent otherwise; `value` is
   * what the verb names on its `ArrayVerb` member (push and insert: the array's length after the operation, product
   * `settleFieldNodeItems.ts:19, 44`), undefined when it names none.
   */
  readonly verbResult?: { readonly value: unknown };
}

/** One written address. A reaction touch exists only when `boundary` is `final`. */
export interface Touch {
  /** The written address. */
  readonly segments: readonly (string | number)[];
  /** True when the write replaces everything below. */
  readonly isWhole: boolean;
  /** `caller`: the operation's own write; `ownReaction`: a reaction's write at or below the operation's target; `foreignReaction`: elsewhere. */
  readonly writer: 'caller' | 'ownReaction' | 'foreignReaction';
}

/** One warning or failure. */
export type Report =
  | {
      /** A whole value that is not JSON was refused. */
      readonly kind: 'valueRefused';
      /** Its address. */
      readonly path: string;
    }
  | {
      /** A write inside a guarded callback was refused. */
      readonly kind: 'writeRefused';
      /** The callback kind. */
      readonly writer: 'handler' | 'resolver';
      /** The written address. */
      readonly path: string;
      /** Authored address of the callback, when known. */
      readonly schemaPath?: string;
    }
  | {
      /** An authored rule failed. */
      readonly kind: 'failure';
      /** The kind of rule. */
      readonly subject:
        | 'gate'
        | 'guard'
        | 'derived'
        | 'flag'
        | 'handler'
        | 'exitPolicy'
        | 'resolver'
        | 'resetInteraction';
      /** Where the rule evaluated. */
      readonly host: Place;
      /** The occurrence the rule served, when it differs from the host. */
      readonly target?: Place;
      /** Authored address of the rule. */
      readonly schemaPath: string;
      /** What was thrown. */
      readonly cause: unknown;
    }
  | {
      /** A handler addressed a field that does not exist. */
      readonly kind: 'injectTarget';
      /** The handler's host. */
      readonly host: Place;
      /** Authored address of the handler. */
      readonly schemaPath: string;
      /** The missing address. */
      readonly targetPath: string;
    }
  | {
      /** A group formula returned a value of the wrong shape. */
      readonly kind: 'virtualValues';
      /** The formula's host. */
      readonly host: Place;
      /** Authored address of the formula. */
      readonly schemaPath: string;
      /** The group's member count. */
      readonly expectedLength: number;
      /** The value returned. */
      readonly received: unknown;
      /** Address of the group. */
      readonly sourcePath: string;
    }
  | {
      /** The selected explicit kinds of a live field share nothing. */
      readonly kind: 'typeConflict';
      /** The field. */
      readonly ref: OccurrenceRef;
      /** Authored address of the conflicting contribution. */
      readonly schemaPath?: string;
      /** False when the previous reading already conflicted. */
      readonly isNew: boolean;
    }
  | {
      /** A budget was exceeded. */
      readonly kind: 'budget';
      /** The phase that exceeded it. */
      readonly phase: 'solve' | 'default' | 'inject' | 'materialize';
      /** Which budget. */
      readonly cause: 'loop' | 'arrayExpansion' | 'lineage';
      /** Iterations run, when counted. */
      readonly iterations?: number;
      /** The rules that took part. */
      readonly participants: readonly {
        /** Data address. */
        readonly path: string;
        /** Authored address. */
        readonly schemaPath: string;
        /** Kind of the exhausted Solve declaration. */
        readonly kind?: string;
        /** Frozen first-charge path when the origin group exceeds its volume limit (MODEL 306). */
        readonly origin?: string;
      }[];
    }
  | {
      /** A recursive shape diverged. */
      readonly kind: 'recursiveShape';
      /** Data address. */
      readonly path: string;
      /** Address of the source that diverged, when known. */
      readonly sourcePath?: string;
      /** Authored address, when known. */
      readonly schemaPath?: string;
    };
