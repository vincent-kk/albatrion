/**
 * The engine's own vocabulary: lifetimes, readings, operations and the engine of one mounted form.
 * @module
 */
import type { ContributionInput, EdgeInput, Kind } from './formInput';
import type { OperationOutcome } from './operationOutcome';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';

/**
 * One lifetime: one instance from its arrival to its departure, and the record lives exactly as long as it (MODEL.md:84).
 * A ref is never reused. Entering refs are allocated in the preorder of the layout being installed, parent first
 * (MODEL.md:289), so a child's ref is greater than its parent's.
 *
 * Items: identity follows the item. An array verb's insertion or removal moves the surviving items after it with their
 * sources and memory; their positions change (listed in `relocations`) and their refs never do; nothing is swapped
 * (MODEL.md:86). A whole write of the array aligns item slots by index: an item whose position stays keeps its ref and
 * takes the new value (MODEL.md:86; product `__tests__/e2e/array-identity.test.tsx` LANDING-164). An item's lifetime
 * ends on removal or truncation, a clear, a `null` or non-array write of its array, or a field of another node type at
 * its slot or an ancestor's (MODEL.md:86). A value entering a position of another tuple template, and a moved item
 * that changes node type, end the old lifetime and start a fresh one there (MODEL.md:84, 86).
 */
export type OccurrenceRef = number & {
  /** Brand that keeps an occurrence reference apart from other numbers; never present at run time. */
  readonly __occurrence: unique symbol;
};

/**
 * A held lifetime or an address. An item is addressed by its ref, which follows the item across verbs, or by segments
 * ending in its current position (a number). A held ref resolves to its lifetime's current address; a ref whose
 * lifetime ended gives the outcome `refused` and writes nothing (MODEL.md:86, last two sentences).
 */
export type Target =
  | OccurrenceRef
  | {
      /** Address from the root. */
      readonly segments: readonly (string | number)[];
    };

/** The schema facts of one occurrence. Input to the product functions `describeSchema` and `readRow`. */
export interface SchemaSite {
  /** The first live candidate edge at the address, which anchors the schema merge. A candidate is live when it has a selected declaration. */
  readonly edge: EdgeInput;
  /** The live candidate edge whose selected contributions hold the first typed facet, when it differs from `edge`; the row is read from it. */
  readonly typedEdge?: EdgeInput;
  /** Every selected contribution, in total order (objects of `FormInput`). The same selection gives the same array. */
  readonly selections: readonly ContributionInput[];
  /** Each `oneOf` with more than one distinct internally gated branch among the selected contributions. Absent when there is no such group. */
  readonly activeGatedBranches?: readonly {
    /** Authored address of the `oneOf` array. */
    readonly schemaPath: string;
    /** Distinct selected branch positions in contribution order. */
    readonly branches: readonly number[];
  }[];
  /** Solved kinds. */
  readonly kinds: readonly Kind[];
  /** True when the selected explicit kinds share nothing. */
  readonly hasTypeConflict: boolean;
  /** The contribution that first emptied the intersection. */
  readonly conflict?: ContributionInput;
}

/**
 * What a product-wrapped callback receives; the wrapper builds the public context from it. `self` and
 * `parent` are the facts of the boundary the model names for that callback: the current one for
 * handlers, the previous commit for exit resolvers.
 */
export interface CallbackSite {
  /** Data address of the field. */
  readonly path: string;
  /** Authored address of the callback. */
  readonly schemaPath: string;
  /** Schema facts of the field. */
  readonly self: SchemaSite;
  /** Schema facts of the parent; undefined at the root. */
  readonly parent?: SchemaSite;
  /** Frozen input for the product's handler context (MODEL 268); absent for exit resolvers. */
  readonly injectionView?: {
    /** Parent's published reading in the layer's solution, null at the root. */
    readonly parentValue: unknown;
    /** Root's published reading in that same solution. */
    readonly rootValue: unknown;
    /** Root's effective schema facts in that same solution. */
    readonly root: SchemaSite;
    /** Form context in that same solution. */
    readonly context: unknown;
  };
}

/**
 * The published state of one live lifetime. Identity is the engine's promise (correction I1): across one operation a
 * member whose content is unchanged is the same object (or the same primitive) as before, and `read` returns the same
 * reading object while no member changed; a reading object is never mutated.
 */
export interface Reading extends SchemaSite {
  /** Address from the root. */
  readonly segments: readonly (string | number)[];
  /** The parent lifetime; undefined at the root. */
  readonly parentRef: OccurrenceRef | undefined;
  /** Whether the field manages children. */
  readonly strategy: 'branch' | 'terminal';
  /** The field's value. */
  readonly value: unknown;
  /** The field's output; a child's output is the same object as its entry in the parent's output. */
  readonly output: unknown;
  /** The stored value shown as the field's source. */
  readonly source: unknown;
  /**
   * Stored entries outside the layout. An array: the values of the positions beyond its fixed prefix when it has no
   * tail template, which are ordered raw extras with no field (MODEL.md:86), in position order, so entry `i` is position
   * `prefix length + i`. An object: its surplus properties. Undefined when there are none.
   */
  readonly extras: readonly unknown[] | Readonly<Record<string, unknown>> | undefined;
  /** The number of positions the array offers: its own length, or 0 when there is no array source. */
  readonly itemCount: number;
  /** Selected `visible` controls joined by and. */
  readonly isVisible: boolean;
  /** Selected `readOnly` controls and keywords joined by or. */
  readonly isReadOnly: boolean;
  /** Selected `disabled` controls joined by or. */
  readonly isDisabled: boolean;
  /** The parent's selected `required` lists name this field. */
  readonly isRequired: boolean;
  /** A present source the field rejects. */
  readonly isMisfit: boolean;
  /**
   * Live children in layout order; null when the field has no child layout. An array: its live items in position order,
   * the fixed prefix first, then the tail items (MODEL.md:86). Positions holding raw extras or inactive members have
   * no entry. An item's position is the last element of its `segments`.
   */
  readonly childRefs: readonly OccurrenceRef[] | null;
}

/** One entry for an outermost inactive descendant with kept data under a live owner. */
export interface InactiveEntry {
  /** Current absolute JSON Pointer of the inactive descendant. */
  readonly path: string;
  /** The whole kept value at that address, including kept portions below it. */
  readonly value: unknown;
}

/** One request, in parameter vocabulary. */
export type OperationInput =
  | {
      /** A value write. */
      readonly kind: 'write';
      /** Written lifetime or address. */
      readonly target: Target;
      /** Written value. */
      readonly value: unknown;
      /** `merge` writes the keys the value names only. */
      readonly mode: 'replace' | 'merge';
      /** `input`: the write is an input element's emission. */
      readonly origin: 'input' | 'call';
    }
  | {
      /** A write computed from the current value. */
      readonly kind: 'update';
      /** Written lifetime or address. */
      readonly target: Target;
      /**
       * Compute the written value.
       * @param value - A copy of the current value
       * @returns The value to write
       */
      update(value: unknown): unknown;
      /** `merge` writes the keys the result names only. */
      readonly mode: 'replace' | 'merge';
      /** `input`: the update is an input element's emission, whose emitted value is the update's result. */
      readonly origin: 'input' | 'call';
    }
  | {
      /**
       * A membership or position edit of an array. The caller refuses a verb at a live field whose selected kinds
       * exclude `array` with `ARRAY_METHOD_ON_NON_ARRAY` before `operate`, from `kinds` and `childRefs`, and the form
       * stays unchanged (MODEL.md:86; product `settle/entries/utils/inputs/settleFieldNodeItems.ts:25-30`). A target
       * whose lifetime ended gives the outcome `refused`. An index outside `itemCount` is no refusal: the outcome is
       * settled with boundary `none`, no list entry, and the `verbResult` its verb names.
       */
      readonly kind: 'array';
      /** Edited lifetime or address: a live array, or the address of a retained array (`settleFieldNodeItems.ts:23-37`). */
      readonly target: Target;
      /** The edit. */
      readonly verb: ArrayVerb;
    }
  | {
      /** A form context replacement. */
      readonly kind: 'context';
      /** The new context. */
      readonly value: unknown;
    }
  | {
      /** A whole load. */
      readonly kind: 'load';
      /** Mount load or form reset. */
      readonly scope: 'mount' | 'formReset';
      /** Loaded data. */
      readonly value: unknown;
      /** Context installed with the load, when given. */
      readonly context?: unknown;
    }
  | {
      /**
       * A reset of a subtree to its load. It needs a form state: a caller sends none before the form's first operation
       * (the product does nothing there, `prepareOperation.ts:107-111`), and the engine throws on one, as the reference
       * interpreter does.
       */
      readonly kind: 'reset';
      /** Reset lifetime or address. */
      readonly target: Target;
    };

/**
 * Membership and position edits; the product has these six and no move or swap (product `record/types/behavior.ts:16-22`).
 * For an array `A` of count `n` (`itemCount`), a push, pop, insert, remove or clear that changes something lists `A` and
 * each ancestor whose reading differs in `readingChanges`, `A` in `sourceChanges`, and a `caller` touch at `A`'s segments
 * with `isWhole` false (product `applyListEdit.ts:136`); the entries each verb adds are on its member. Reactions add
 * their own entries. A verb that changes nothing has boundary `none` and no list entry besides `reports`. In a tuple, a
 * value shifted into a position of another template departs with its lifetime and arrives as a fresh one, not a
 * relocation; a position beyond a fixed prefix with no tail template holds a raw extra, so an edit there changes `A`'s
 * `extras` and no lifetime arrives, departs or moves for it (MODEL.md:86; product `applyListEdit.ts:83-110`).
 */
export type ArrayVerb =
  | {
      /**
       * Append at position `n` (MODEL.md:86). Adds: the new item and its live subtree to `arrivals`, the new lifetimes
       * that hold a source to `sourceChanges`, a `caller` touch at `[...A, n]` with `isWhole` true. `verbResult`: the
       * array's length after the operation (product `settleFieldNodeItems.ts:19, 44`; `readArrayLength.ts:12`).
       */
      readonly kind: 'push';
      /** Appended value; undefined appends an empty item. */
      readonly value?: unknown;
    }
  | {
      /**
       * Remove the last item and return its value (MODEL.md:86). Adds: the item and its subtree to `departures`.
       * `verbResult`: the removed item's value, read before the edit (product `applyListEdit.ts:75-79`). At `n` 0: no
       * change and no `verbResult` value (`applyListEdit.ts:53-59`).
       */
      readonly kind: 'pop';
    }
  | {
      /**
       * Insert before position `index`. Adds: as `push` at `index`, and to `relocations` every lifetime at positions
       * `index` to `n - 1` and below them, each with the address it had. `verbResult`: the array's length after the
       * operation. An `index` that is not an integer in `0..n`: no change, `verbResult` `n` (`applyListEdit.ts:67-73`).
       */
      readonly kind: 'insert';
      /** Position. */
      readonly index: number;
      /** Inserted value; undefined inserts an empty item. */
      readonly value?: unknown;
    }
  | {
      /**
       * Remove position `index`. Adds: the item and its subtree to `departures`, and to `relocations` every lifetime at
       * positions `index + 1` to `n - 1` and below them. `verbResult`: the removed item's value, read before the edit. An
       * `index` that is not an integer in `0..n - 1`: no change, no `verbResult` value (`applyListEdit.ts:74-79`).
       */
      readonly kind: 'remove';
      /** Position. */
      readonly index: number;
    }
  | {
      /**
       * A whole write of position `index`: the item keeps its ref when its node type stays (MODEL.md:84), and lifetimes
       * below it arrive and depart as a whole write decides. Lists: the item and each ancestor whose reading differs in
       * `readingChanges`, each lifetime whose source differs in `sourceChanges`, a `caller` touch at `[...A, index]`
       * with `isWhole` true; a position that is a raw extra changes `A`'s `extras` and also touches `A`
       * (`planArrayWrites.ts:147-180`). No `relocations`. `verbResult`: the value the position holds after the commit
       * (product `settle/operation/utils/arrays/readArrayResult.ts:9-24`). An `index` that is not an integer in
       * `0..n - 1`: no change, no `verbResult` value (`planArrayWrites.ts:140-146`).
       */
      readonly kind: 'update';
      /** Position. */
      readonly index: number;
      /** New value. */
      readonly value: unknown;
    }
  | {
      /**
       * Remove every item (MODEL.md:86). Adds: every item and its subtree to `departures`. No `verbResult` value. At `n`
       * 0: no change, the value is kept (MODEL.md:86; `applyListEdit.ts:53-59`).
       */
      readonly kind: 'clear';
    };

/** One registered exit resolver. */
export interface ResolverInput {
  /** The lifetime it serves. */
  readonly ref: OccurrenceRef;
  /**
   * Compute the exit value.
   * @param output - A copy of the field's output at the previous commit
   * @param site - The schema facts of the departing field and its parent
   * @returns The exit value
   */
  resolve(output: unknown, site: CallbackSite): unknown;
}

/** Per-call services. */
export interface OperationServices {
  /**
   * Whether automatic writes (formulas, defaults, injections) are held off for this operation, of any kind: the call's
   * own override, else the form option (product `settle/operation/operation.ts:103-106`).
   */
  readonly disableAutomaticWrites: boolean;
  /** Form option. */
  readonly unsetOnInactive: boolean;
  /** Registered exit resolvers, in registration order per lifetime. */
  readonly resolvers: readonly ResolverInput[];
}

/** The stored interaction pair of one lifetime. */
export interface InteractionPair {
  /** The field was edited. */
  readonly isEdited: boolean;
  /** The field was touched. */
  readonly isTouched: boolean;
}

/** The engine of one mounted form. */
export interface FormEngine {
  /**
   * Run one operation to its boundary. Synchronous; throws only on an internal error.
   * @param input - The request
   * @param services - Per-call services
   * @returns Everything the operation published
   */
  operate(input: OperationInput, services: OperationServices): OperationOutcome;
  /**
   * Read the reading at the last boundary.
   * @param ref - A lifetime
   * @returns The reading, the same object as at the previous boundary when no member changed; undefined when the
   * lifetime is not live
   */
  read(ref: OccurrenceRef): Reading | undefined;
  /**
   * Read one entry per outermost inactive descendant with kept data under this live lifetime. A group lists its
   * members' entries. Listing owners share an entry, and it is the same object across consecutive publications
   * while its path and whole kept value, including key order, agree.
   * @param ref - The lifetime whose list to read
   * @returns The entries in layout order, or an empty list when the lifetime is not live. The owner's array is
   * reused while its ordered entry references agree.
   */
  readInactiveEntries(ref: OccurrenceRef): readonly InactiveEntry[];
  /** The root's current lifetime ref. The root has no reading while inactive and receives a fresh ref on readmission. */
  readonly rootRef: OccurrenceRef;
  /** The form's output at the last boundary. */
  readonly rootOutput: unknown;
  /** The form's stored source at the last boundary. */
  readonly rootSource: unknown;
  /** The context at the last boundary. */
  readonly context: unknown;
  /**
   * Read the load original at the lifetime's current address.
   * @param ref - A lifetime
   * @returns The same object on every call until the next load
   */
  readOriginal(ref: OccurrenceRef): ModelValue;
  /**
   * Read the stored value an input compares its emission with.
   * @param ref - A lifetime
   * @param emptyItem - The value that stands for an item with no stored value
   * @returns The stored value
   */
  readStored(ref: OccurrenceRef, emptyItem: unknown): unknown;
  /**
   * Store an interaction patch.
   * @param ref - A lifetime
   * @param patch - The members to set; absent reads the pair
   * @returns The stored pair
   */
  setInteraction(
    ref: OccurrenceRef,
    patch?: { readonly isEdited?: boolean; readonly isTouched?: boolean },
  ): InteractionPair;
  /**
   * Record a write attempted inside a guarded callback.
   * @param path - The written address
   * @returns False when no callback is running
   */
  refuseCallbackWrite(path: string): boolean;
}
