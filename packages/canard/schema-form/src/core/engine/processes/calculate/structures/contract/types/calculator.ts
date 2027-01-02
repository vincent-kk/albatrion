/**
 * The engine's own vocabulary: lifetimes, readings, operations and the engine of one mounted form.
 * @module
 */
import type { ContributionInput, EdgeInput, Kind } from './graphInput';
import type { OperationOutcome } from './operationOutcome';
import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

/**
 * One lifetime: one instance from its arrival to its departure, and the record lives exactly as long as it.
 * A ref is never reused. Entering refs are allocated in the preorder of the layout being installed, parent first,
 * so a child admitted together with its parent has the greater ref.
 *
 * Items: identity follows the item. An array verb's insertion or removal moves the surviving items after it with their
 * sources and memory; their positions change (listed in `relocations`) and their refs never do; nothing is swapped.
 * A whole write of the array aligns item slots by index: an item whose position stays keeps its ref and
 * takes the new value. An item's lifetime
 * ends on removal or truncation, a clear, a `null` or non-array write of its array, or a field of another node type at
 * its slot or an ancestor's. A value entering a position of another tuple template, and a moved item
 * that changes node type, end the old lifetime and start a fresh one there.
 */
export type OccurrenceRef = number & {
  /** Brand that keeps an occurrence reference apart from other numbers; never present at run time. */
  readonly __occurrence: unique symbol;
};

/**
 * A held lifetime or an address. An item is addressed by its ref, which follows the item across verbs, or by segments
 * ending in its current position (a number). A held ref resolves to its lifetime's current address; a ref whose
 * lifetime ended gives the outcome `refused` and writes nothing.
 */
export type Target =
  | OccurrenceRef
  | {
      /** Address from the root. */
      readonly segments: readonly (string | number)[];
    };

/** The schema facts of one occurrence. Input to the product functions `readEffectiveSchema` and `readRow`. */
export interface SchemaSite {
  /** The live candidate edge that stands for the address and anchors the schema merge (`findLeadingCandidate`). A candidate is live when it has a selected declaration. */
  readonly edge: EdgeInput;
  /** The live candidate edge whose node gives the row of the declaration that decides it, when another one holds that declaration first. */
  readonly typedEdge?: EdgeInput;
  /** Every selected contribution, in total order (objects of `GraphInput`). The same selection gives the same array. */
  readonly selections: readonly ContributionInput[];
  /**
   * The same contributions in the order in which their settings replace each other, where the place of a template tells it.
   * Without it the references beside which they stand do.
   */
  readonly settings?: readonly ContributionInput[];
  /**
   * The same contributions as they are written, each at its last open way. A keyword that several state and that is not joined, such as
   * `$ref` or `items`, is that of the last one, and the shown `allOf` lists their pieces in this order.
   */
  readonly written?: readonly ContributionInput[];
  /** Present when more than one way to a shape among them is open, so that none is the only one. */
  readonly hasSeveralShapes?: true;
  /**
   * The contribution that decides the node, or null where none has kinds. The calculation chose the place of the field by it, so the row
   * looks for no other one. Absent on a field whose declarations always apply together, which tell it themselves.
   */
  readonly typedContribution?: ContributionInput | null;
  /** Each `oneOf` with more than one distinct internally gated branch among the selected contributions. Absent when there is no such group. */
  readonly activeGatedBranches?: readonly {
    /** Authored address of the `oneOf` array. */
    readonly schemaPath: string;
    /** Distinct selected branch positions in contribution order. */
    readonly branches: readonly number[];
  }[];
  /** Solved kinds; in a type conflict those that the types which stay leave. */
  readonly kinds: readonly Kind[];
  /** In a type conflict, the kinds that the shown schema names: those of the first type that stays, as it states them. */
  readonly namedKinds?: readonly Kind[];
  /**
   * The kinds of the place that the calculation chose for the field. The row has one of them whichever declaration gives the row, because a
   * type that always applies can leave that declaration a row of another place. Absent on a field whose declarations always apply together,
   * which has one place.
   */
  readonly placeTypes?: readonly Kind[];
  /** True when the selected explicit kinds share nothing. */
  readonly hasTypeConflict: boolean;
  /** The contribution that first emptied the intersection. */
  readonly conflict?: ContributionInput;
  /** On a list with declared rows, what the rows show that are not there yet. The same facts give the same object. */
  readonly absentRows?: AbsentRows;
}

/** The schema facts of a field as a handler reads them, with the children that the form of its wave has. */
export interface ShownSite extends SchemaSite {
  /** Absent on a field that has no fields and no rows. */
  readonly children?: {
    /** Whether they are rows, which a tuple shows at their places. */
    readonly isList: boolean;
    /** Tell whether there is one, without the facts of any. False once the handler returned. */
    hasAny(): boolean;
    /**
     * List them in the order in which a node lists its children, each with its name.
     * @returns Undefined once the handler returned, because the form went on.
     */
    list(): readonly (readonly [name: string, site: ShownSite])[] | undefined;
  };
}

/** The schema facts of a row that is not there yet, or of a field in one. */
export interface AbsentSite extends SchemaSite {
  /** On an object, the fields that every such row has. The same facts give the same object. */
  readonly absentFields?: AbsentFields;
}

/** The fields of an object in a row that is not there yet. */
export interface AbsentFields {
  /**
   * Present where a definition came back to itself: the fields are shown as the declarations that apply write them. `names` tells
   * then every name the object can have, and no field has facts.
   */
  readonly isWritten?: true;
  /** The facts of each field, in the order of the layout. */
  readonly sites: readonly AbsentSite[];
  /** The name of each field. */
  readonly names: readonly string[];
}

/** What the rows of a list show that are not there yet: what holds for every row, whatever it will contain. */
export interface AbsentRows {
  /**
   * The facts by tuple position, with the repeated row after the last one. No selected contribution where nothing declares the
   * row now, and null for a tuple position that no declaration offers; undefined for a definition that comes back to itself inside a
   * row, which is shown as it is written.
   */
  readonly sites: readonly (AbsentSite | null | undefined)[];
  /** Number of tuple positions. */
  readonly tupleLength: number;
}

/**
 * What a product-wrapped handler receives; the wrapper builds the public context from it. `self` and
 * `parent` are the facts of the current boundary.
 */
export interface CallbackSite {
  /** Data address of the field. */
  readonly path: string;
  /** Authored address of the callback. */
  readonly schemaPath: string;
  /** Schema facts of the field. */
  readonly self: ShownSite;
  /** Schema facts of the parent; undefined at the root. */
  readonly parent?: ShownSite;
  /** Frozen input for the product's handler context. */
  readonly injectionView?: {
    /** Parent's published reading in the layer's solution, null at the root. */
    readonly parentValue: unknown;
    /** Root's published reading in that same solution. */
    readonly rootValue: unknown;
    /** Root's effective schema facts in that same solution. */
    readonly root: ShownSite;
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
  /**
   * Present where the value chooses between a node with rows and one with names. An array verb runs on the field whatever it shows, because
   * the verb makes the value a list.
   */
  readonly canTakeRows?: true;
  /** The field's value. */
  readonly value: unknown;
  /** The field's output; a child's output is the same object as its entry in the parent's output. */
  readonly output: unknown;
  /** The stored value shown as the field's source. */
  readonly source: unknown;
  /**
   * Stored entries outside the layout. An array: the values of the positions beyond its fixed prefix when it has no
   * tail template, which are ordered raw extras with no field, in position order, so entry `i` is position
   * `prefix length + i`; a place inside the prefix without a schema shows its value in `value` and `output` alone.
   * An object: its surplus properties. Undefined when there are none.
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
   * the fixed prefix first, then the tail items. Positions holding raw extras or inactive members have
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
       * exclude `array` and that shows no list with `ARRAY_METHOD_ON_NON_ARRAY` before `operate` (`canEditItems`), and the form
       * stays unchanged. A target
       * whose lifetime ended gives the outcome `refused`. An index outside `itemCount` is no refusal: the outcome is
       * settled with boundary `none`, no list entry, and the `verbResult` its verb names.
       */
      readonly kind: 'array';
      /** Edited lifetime or address: a live array, or the address of a retained array. */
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
       * (`settleFieldNodeSubtreeReset` does nothing there), and the engine throws on one.
       */
      readonly kind: 'reset';
      /** Reset lifetime or address. */
      readonly target: Target;
    };

/**
 * Membership and position edits; there is no move or swap.
 * For an array `A` of count `n` (`itemCount`), a push, pop, insert, remove or clear that changes something lists `A` and
 * each ancestor whose reading differs in `readingChanges`, `A` in `sourceChanges`, and a `caller` touch at `A`'s segments
 * with `isWhole` false; the entries each verb adds are on its member. Reactions add
 * their own entries. A verb that changes nothing has boundary `none` and no list entry besides `reports`; an
 * `update` that writes an equal value still lists its touch. In a tuple, a
 * value shifted into a position of another template departs with its lifetime and arrives as a fresh one, not a
 * relocation; a position beyond a fixed prefix with no tail template holds a raw extra, so an edit there changes `A`'s
 * `extras` and no lifetime arrives, departs or moves for it.
 */
export type ArrayVerb =
  | {
      /**
       * Append at position `n`. Adds: the new item and its live subtree to `arrivals`, the new lifetimes
       * that hold a source to `sourceChanges`, a `caller` touch at `[...A, n]` with `isWhole` true. `verbResult`: the
       * array's length after the operation.
       */
      readonly kind: 'push';
      /** Appended value; undefined appends an empty item. */
      readonly value?: unknown;
    }
  | {
      /**
       * Remove the last item and return its value. Adds: the item and its subtree to `departures`.
       * `verbResult`: the removed item's value, read before the edit. At `n` 0: no
       * change and no `verbResult` value.
       */
      readonly kind: 'pop';
    }
  | {
      /**
       * Insert before position `index`. Adds: as `push` at `index`, and to `relocations` every lifetime at positions
       * `index` to `n - 1` and below them, each with the address it had. `verbResult`: the array's length after the
       * operation. An `index` that is not an integer in `0..n`: no change, `verbResult` `n`.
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
       * `index` that is not an integer in `0..n - 1`: no change, no `verbResult` value.
       */
      readonly kind: 'remove';
      /** Position. */
      readonly index: number;
    }
  | {
      /**
       * A whole write of position `index`: the item keeps its ref when its node type stays, and lifetimes
       * below it arrive and depart as a whole write decides. Lists: the item and each ancestor whose reading differs in
       * `readingChanges`, each lifetime whose source differs in `sourceChanges`, a `caller` touch at `[...A, index]`
       * with `isWhole` true; a position that is a raw extra changes `A`'s `extras`.
       * No `relocations`. `verbResult`: the value the position holds after the commit.
       * An `index` that is not an integer in `0..n - 1`: no change, no `verbResult` value. At a row that is off:
       * no change, and `verbResult` is the value the row keeps.
       */
      readonly kind: 'update';
      /** Position. */
      readonly index: number;
      /** New value. */
      readonly value: unknown;
    }
  | {
      /**
       * Remove every item. Adds: every item and its subtree to `departures`. No `verbResult` value. At `n`
       * 0: no change, the value is kept.
       */
      readonly kind: 'clear';
    };

/** The stored interaction pair of one lifetime. */
export interface InteractionPair {
  /** The field was edited. */
  readonly isEdited: boolean;
  /** The field was touched. */
  readonly isTouched: boolean;
}

/** The engine of one mounted form. */
export interface Calculator {
  /**
   * Run one operation to its boundary. Synchronous; throws only on an internal error.
   * @param input - The request
   * @returns Everything the operation published
   */
  operate(input: OperationInput): OperationOutcome;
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
   * Read which declarations apply at a lifetime whose template several places share, as this place brings them.
   * `Reading.selections` names those of the place the template was compiled for.
   * @param ref - A lifetime
   * @returns The contributions of the place; undefined where `Reading.selections` tells them or the lifetime is not live
   */
  readPlacedContributions(
    ref: OccurrenceRef,
  ): readonly ContributionInput[] | undefined;
  /**
   * Read which conditions told from a field hold. A declaration that several ways bring has the conditions of every way, and only
   * those of the open ones say how it came to apply.
   * @param ref - A lifetime
   * @returns Their authored addresses, once for each condition; none where the lifetime is not live
   */
  readHeldConditions(ref: OccurrenceRef): readonly string[];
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
   * Refuse a write that a function the form called attempts while an input settles, and report it.
   * @param path - The written address
   * @returns Whether an input is settling, so the write must not start
   */
  refuseCallbackWrite(path: string): boolean;
}
