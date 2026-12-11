/**
 * The engine's own vocabulary: lifetimes, readings, operations and the engine of one mounted form.
 * @module
 */
import type { ContributionInput, EdgeInput, Kind } from './formInput';
import type { OperationOutcome } from './operationOutcome';

/** One lifetime. Never reused. */
export type OccurrenceRef = number & {
  /** Brand that keeps an occurrence reference apart from other numbers; never present at run time. */
  readonly __occurrence: unique symbol;
};

/** A held lifetime or an address. */
export type Target =
  | OccurrenceRef
  | {
      /** Address from the root. */
      readonly segments: readonly (string | number)[];
    };

/** The schema facts of one occurrence. Input to the product functions `describeSchema` and `readRow`. */
export interface SchemaSite {
  /** The first live candidate edge at the address: the anchor of the schema merge. */
  readonly edge: EdgeInput;
  /** The live candidate edge whose selected contributions hold the first typed facet, when it differs from `edge`; the row is read from it. */
  readonly typedEdge?: EdgeInput;
  /** Every selected contribution, in total order (objects of `FormInput`). */
  readonly selections: readonly ContributionInput[];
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
  /** Stored entries outside the layout: values of surplus items, or an object of surplus properties. */
  readonly extras: readonly unknown[] | Readonly<Record<string, unknown>> | undefined;
  /** Item positions an array branch offers, retained ones included; 0 elsewhere. */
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
  /** Live children in layout order; null when the field has no child layout. */
  readonly childRefs: readonly OccurrenceRef[] | null;
}

/** One retained value at an address that is not live. */
export interface InactiveEntry {
  /** Data address of the retained value. */
  readonly path: string;
  /** The retained value. */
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
      /** True when the write is not the caller's own input. */
      readonly automatic: boolean;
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
      /** True when the write is not the caller's own input. */
      readonly automatic: boolean;
    }
  | {
      /** A membership or position edit of an array. */
      readonly kind: 'array';
      /** Edited lifetime or address. */
      readonly target: Target;
      /** The edit. */
      readonly verb: ArrayVerb;
      /** True when the edit is not the caller's own input. */
      readonly automatic: boolean;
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
      /** A reset of a subtree to its load. */
      readonly kind: 'reset';
      /** Reset lifetime or address. */
      readonly target: Target;
    };

/** Membership and position edits. */
export type ArrayVerb =
  | {
      /** Append. */
      readonly kind: 'push';
      /** Appended value; undefined appends an empty item. */
      readonly value?: unknown;
    }
  | {
      /** Remove the last item. */
      readonly kind: 'pop';
    }
  | {
      /** Insert before a position. */
      readonly kind: 'insert';
      /** Position. */
      readonly index: number;
      /** Inserted value; undefined inserts an empty item. */
      readonly value?: unknown;
    }
  | {
      /** Remove one position. */
      readonly kind: 'remove';
      /** Position. */
      readonly index: number;
    }
  | {
      /** Replace one position. */
      readonly kind: 'update';
      /** Position. */
      readonly index: number;
      /** New value. */
      readonly value: unknown;
    }
  | {
      /** Remove every item. */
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
  /** Form option. */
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
   * Read the retained values this lifetime lists: its own and its descendants'; a group lists its members'.
   * One entry object per retained source slot, the same object while that source is unchanged, also while it
   * is masked; another slot at the same address is another object.
   * @param ref - A lifetime
   * @returns The entries in address order
   */
  readInactiveEntries(ref: OccurrenceRef): readonly InactiveEntry[];
  /** The root lifetime; it has no reading while the root is not live. */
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
  readOriginal(ref: OccurrenceRef): unknown;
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
