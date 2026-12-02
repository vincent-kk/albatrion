import type { BlueprintNode, SchemaTypeName } from '../../blueprint';
import type { NodeStrategy } from '../../types/strategy';
import type { DeclarationKey, FieldPath, InstanceId } from './address';
import type { ModelValue, OpaqueValue } from './modelData';

/** Stable address and identity shared by the source's storage shapes. */
interface FieldSourceBinding {
  /** Mount-local binding of the property or aligned array position. */
  readonly slot: string;
  /** Parent binding, including when the retained parent has no live lifetime. */
  readonly parentSlot?: string;
  /** Current typed path of the binding. */
  readonly path: FieldPath;
  /** Parent lifetime when installed, absent for the root or an unmaterialized parent. */
  readonly parent?: InstanceId;
  /** Lifetime when allocated. An unmaterialized slot can already hold input. */
  readonly instance?: InstanceId;
  /** Template identity within this form's analysis. */
  readonly template: BlueprintNode['id'];
  /** Node type of the most recent lifetime to hold the source. */
  readonly nodeType?: BlueprintNode['kind'];
  /** Strategy at the last successful commit of this live or retained container owner. */
  readonly lastStrategy?: NodeStrategy;
  /** The departure retains this slot for inactive publication by its own setting or as an already inactive array item. */
  readonly isRetainedOnDeparture?: true;
}

/** Data held by a branch independently of the currently selected kind. */
interface SplitFieldContent {
  /** Split branches keep only own scalar data in `value`. */
  readonly storage: 'split';
  /** A scalar or absence. Container payloads are in the envelopes and child slots. */
  readonly value: string | number | boolean | null | undefined | OpaqueValue;
  /** Which envelope the last raw write installed; selection does not update this tag. */
  readonly rawContainer?: 'object' | 'array';
  /** Own object presence and opaque keys; an empty record represents a present object. */
  readonly object?: Readonly<Record<string, ModelValue>>;
  /** Installed length and ordered untemplated entries of an array source. */
  readonly array?: {
    /** Installed extent restored for retained children after the array's own source was cleared. */
    readonly isExtentOnly?: true;
    /** Number of installed positions, including untemplated extras. */
    readonly length: number;
    /** Untemplated entries in ascending index order within the installed extent. */
    readonly rawExtras: readonly {
      /** Physical array position outside the templated positions. */
      readonly index: number;
      /** Raw entry, with undefined preserving an absent position. */
      readonly value: ModelValue;
    }[];
  };
}

/**
 * One store slot with a single home for each stored value. A whole value has no
 * envelopes or separately installed children carrying its entries. A split slot
 * holds declared entries only at their child slots, opaque keys in `object`,
 * untemplated positions in `array.rawExtras` and a scalar only in `value`.
 * The source belongs to the lifetime identified by its selected node type.
 */
export type FieldSource = FieldSourceBinding &
  (
    | SplitFieldContent
    | {
        /** Terminal or still unsplit input with no separately installed contents. */
        readonly storage?: 'whole';
        /** The whole input payload, including a scalar or absence. */
        readonly value: ModelValue;
        /** Whole values have no separately stored object envelope. */
        readonly object?: never;
        /** Whole values have no separately stored array envelope. */
        readonly array?: never;
        /** Whole values carry their own raw kind. */
        readonly rawContainer?: never;
      }
  );

/** Selected kinds for the field at a typed data address, absent at opaque places. */
export type ReadLoadTypes = (
  path: FieldPath,
) => readonly SchemaTypeName[] | undefined;

/** The type and ownership channels read while merging protected initial data. */
export interface ReadProtectionTypes extends ReadLoadTypes {
  /** Ownership of a slot encountered in this scope, including retained owners. */
  readStrategy(path: FieldPath): NodeStrategy | undefined;
}

/** Initial data and schema default anchors for the current load, scoped by token ancestry. */
export interface LoadProtection {
  /** Surviving opening hosts constraining extent without a new appearance baseline. */
  readonly enclosures?: readonly FieldSource[];
  /** Root, subtree or the constituent subtrees of one virtual group reset. */
  readonly scopes: readonly FieldPath[];
  /** Raw default entries overlaid within each corresponding load scope. */
  readonly defaults?: readonly ModelValue[];
  /** Protected source portions with their presence and data-declared places intact. */
  readonly anchors: readonly {
    /** Original protected data, including source presence and installed places. */
    readonly source: FieldSource;
    /** Ownership that determines whether a later rule can replace the anchor. */
    readonly origin:
      | {
          /** Source supplied by the caller of this load. */
          readonly kind: 'input';
        }
      | {
          /** Source supplied by a schema default during this load. */
          readonly kind: 'default';
          /** Authored default occurrence that supplied the protected value. */
          readonly declaration: DeclarationKey;
        };
  }[];
}

/** The source and scoped initialization of an operation-local terminal opening. */
export interface StrategyOpening {
  /** The terminal source before distributing the child load. */
  readonly source: FieldSource;
  /** Accepted raw portions and the child subtrees that appeared. */
  readonly load: LoadProtection;
}
