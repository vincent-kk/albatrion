import type { BlueprintNode } from '../../blueprint';
import type { DeclarationKey, FieldPath, InstanceId } from './address';
import type { ModelValue } from './modelData';

/** One store slot, live or retained, with exactly one source for its binding. */
export interface FieldSource {
  /** Mount-local binding key, distinguishing inactive alternatives and item folds. */
  readonly slot: string;
  /** Parent binding, including when the retained parent has no live lifetime. */
  readonly parentSlot?: string;
  /** Current path. Different retained folds can share it. */
  readonly path: FieldPath;
  /** Parent lifetime when installed, absent for the root or an unmaterialized parent. */
  readonly parent?: InstanceId;
  /** Lifetime when allocated. An unmaterialized slot can already hold input. */
  readonly instance?: InstanceId;
  /** Template identity within this form's analysis. */
  readonly template: BlueprintNode['id'];
  /** True for an explicitly installed value, including an empty container. */
  readonly hasSource: boolean;
  /** Raw scalar or container source, before interpretation. */
  readonly value: ModelValue;
  /** Retained object and array channels of a field whose declaration can switch container kind within one lifetime. */
  readonly retainedContainers?: {
    /** Raw object channel; undefined when it has received no source. */
    readonly object: Readonly<Record<string, ModelValue>> | undefined;
    /** Raw array channel; undefined when it has received no source. */
    readonly array: readonly ModelValue[] | undefined;
  };
  /** Supplied position whose initial item kind has yet to be selected. */
  readonly unboundItem?: true;
  /** Opaque object properties outside the declared shape. */
  readonly extras?: Readonly<Record<string, ModelValue>>;
  /** Installed length and ordered untemplated entries of an array source. */
  readonly array?: {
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

/** Initial data and schema default anchors for the current load, scoped by token ancestry. */
export interface LoadProtection {
  /** Root, subtree or the constituent subtrees of one virtual group reset. */
  readonly scopes: readonly FieldPath[];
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
