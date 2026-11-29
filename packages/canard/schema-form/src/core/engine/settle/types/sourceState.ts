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
  /** Opaque object properties outside the declared shape. */
  readonly extras?: Readonly<Record<string, ModelValue>>;
  /** Installed length and ordered untemplated entries of an array source. */
  readonly array?: {
    readonly length: number;
    readonly rawExtras: readonly {
      readonly index: number;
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
    readonly source: FieldSource;
    readonly origin:
      | { readonly kind: 'input' }
      | { readonly kind: 'default'; readonly declaration: DeclarationKey };
  }[];
}
