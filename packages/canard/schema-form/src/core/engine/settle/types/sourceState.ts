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
  /** Identity of the nearest array member, established before a field instance is admitted. */
  readonly itemMembership?: readonly [];
  /** Template identity within this form's analysis. */
  readonly template: BlueprintNode['id'];
  /** Node type of the most recent lifetime to hold the source. */
  readonly nodeType?: BlueprintNode['kind'];
  /** Strategy at the last successful commit of this live or retained container owner. */
  readonly lastStrategy?: NodeStrategy;
  /** The departure retains this slot for inactive publication by its own setting or as an already inactive array item. */
  readonly isRetainedOnDeparture?: true;
  /** Upper bound for installed child bindings, including dormant positions. */
  readonly itemBindingCount?: number;
  /** Positions admitted for retained children after departure, separate from the owned extent. */
  readonly retainedItemCount?: number;
}

/** One raw array's own extent and entries without child templates. */
interface ArraySource {
  /** Number of positions, including untemplated extras. */
  readonly length: number;
  /** Untemplated positions in ascending order within the installed extent. */
  readonly rawExtras: readonly {
    readonly index: number;
    readonly value: ModelValue;
  }[];
}

/** Scalar or absence in a split binding. Opaque values carry no split children. */
type SplitScalar = string | number | boolean | null | undefined | OpaqueValue;

/** The address holds one source. Child bindings have their own slots. */
export type FieldSourceContent =
  | ({ readonly storage: 'split' } & (
      | {
          readonly rawContainer: 'object';
          readonly object: Readonly<Record<string, ModelValue>>;
          readonly array?: never;
          readonly value: undefined;
        }
      | {
          readonly rawContainer: 'array';
          readonly object?: never;
          readonly array: ArraySource;
          readonly value: undefined;
        }
      | {
          readonly rawContainer?: never;
          readonly object?: never;
          readonly array?: never;
          readonly value: SplitScalar;
        }
    ))
  | {
      /** Terminal or unsplit input owns its entire value. */
      readonly storage?: 'whole';
      readonly rawContainer?: never;
      readonly object?: never;
      readonly array?: never;
      readonly value: ModelValue;
    };

/** Binding metadata paired with a single stored source. */
export type FieldSource = FieldSourceBinding & FieldSourceContent;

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
