/**
 * What one operation published: the lists a publisher installs without reading the engine's state.
 * @module
 */
import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { OccurrenceRef } from './calculator';
import type { EdgeInput } from './graphInput';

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
       * `DETACHED_NODE_WRITE`.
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

/** One misfit notice. A field can have two: one for a refused default and one for the source it holds. */
export interface MisfitNotice {
  /** A misfit lifetime that was not misfit before or lies inside the operation's load scope. */
  readonly ref: OccurrenceRef;
  /**
   * `fill`: a default wrote the address here, or was refused (`refused`); `load`; `write`: the address was written here;
   * `gate`: otherwise.
   */
  readonly origin: 'fill' | 'load' | 'write' | 'gate';
  /** The default that the field could not read as it appeared. The field does not hold it and need not be a misfit. */
  readonly refused?: { readonly value: unknown };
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
   * `final`: the readings show the settled input; `none`: no reading, layout or stored value differs, as after an input
   * that spent a budget, which is discarded whole and leaves only its reports. The commit number
   * advances when this is not `none` or `reports` holds anything other than `valueRefused`.
   */
  readonly boundary: 'none' | 'final';
  /** Lifetimes whose interaction state a reset invalidates; `form` also drops declaration keys. */
  readonly interactionResets?: {
    /** The reset's reach. */
    readonly scope: 'subtree' | 'form';
    /** The scope's subtree in the previous layout, breadth-first. */
    readonly refs: readonly OccurrenceRef[];
  };
  /**
   * Lifetimes that ended, with the load original each had. List each previously live departure once, walking the
   * previous child layout in preorder from the outermost departing roots. A departing lifetime is never in `relocations`: when its parent continues at
   * another address, its record follows the parent's; inside a departing parent it
   * keeps its address.
   */
  readonly departures: readonly {
    /** The ended lifetime. */
    readonly ref: OccurrenceRef;
    /** The load original at the address it had at the previous boundary, before the operation moved any item. */
    readonly original: ModelValue;
  }[];
  /**
   * Lifetimes that began, parent before child, in new-layout order: an item a verb adds comes with its live subtree. A
   * consumer needs the order to create a parent's record before its children's.
   */
  readonly arrivals: readonly OccurrenceRef[];
  /**
   * The arrivals that go on with the field of a departure, each with that departure: the field stayed live while the type of
   * its node changed, or its row moved into another template of a tuple. Its errors and its interaction state go on with it.
   */
  readonly continuations: readonly {
    /** The arrival. */
    readonly ref: OccurrenceRef;
    /** The departure whose field it goes on with. */
    readonly previousRef: OccurrenceRef;
  }[];
  /** Lifetimes a whole load continued at their place, delivered as entering, in new-layout order. */
  readonly reloads: readonly OccurrenceRef[];
  /**
   * Continuing lifetimes whose address differs, with the address each had: after an insert or a remove, every item after
   * the edited position and every lifetime below those items. An address change alone does not put a lifetime in `readingChanges`. No order: a consumer treats it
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
  /** Misfit notices in new-layout order. */
  readonly misfitNotices: readonly MisfitNotice[];
  /** Addresses written, exact, in execution order. */
  readonly touches: readonly Touch[];
  /** Warnings and failures in delivery order. */
  readonly reports: readonly Report[];
  /** The value an input-origin write showed. */
  readonly emission?: { readonly value: unknown };
  /**
   * The result of an array verb, present when the verb names a value and absent otherwise; `value` is
   * what the verb names on its `ArrayVerb` member (push and insert: the array's length after the operation).
   */
  readonly verbResult?: { readonly value: unknown };
}

/**
 * One written address. A reaction touch exists only when `boundary` is `final`; a discarded write touches its target
 * alone.
 */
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
      /** A write was refused because a function the form called attempted it while the input settled. */
      readonly kind: 'writeRefused';
      /** The written address. */
      readonly path: string;
      /** Authored address of the handler that attempted it; absent for any other function. */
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
        | 'resetInteraction';
      /** Where the rule evaluated. */
      readonly host: Place;
      /** Authored address of the rule. */
      readonly schemaPath: string;
      /** What was thrown. */
      readonly cause: unknown;
    }
  | {
      /** A handler wrote to a position its list does not have, or returned an address the form's data cannot have. */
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
      /** The selected explicit kinds of a live field share nothing, and did not before the operation. */
      readonly kind: 'typeConflict';
      /** The field. */
      readonly ref: OccurrenceRef;
      /** Authored address of the conflicting contribution. */
      readonly schemaPath?: string;
    }
  | {
      /** A budget was exceeded. */
      readonly kind: 'budget';
      /** What exceeded its limit: the waves of the input, or the fields and depth of the form. */
      readonly phase: 'wave' | 'structure';
      /** Which budget. */
      readonly cause: 'waveLimit' | 'structureLimit';
      /** Waves run, when they were counted. */
      readonly iterations?: number;
      /** The rules and conditions that changed in the last wave, in layout order. */
      readonly participants: readonly {
        /** Data address. */
        readonly path: string;
        /** Authored address. */
        readonly schemaPath: string;
        /** Kind of the declaration. */
        readonly kind?: string;
      }[];
    };
