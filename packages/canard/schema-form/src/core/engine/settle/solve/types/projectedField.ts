import type { BlueprintNode, SchemaTypeName } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { HandlerContext } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import type { ArrayProjection, FormulaOrigin } from './arrayProjection';
import type { BoundDeclaration } from './boundDeclaration';
import type { FoldProjection } from './foldProjection';
import type { RecursiveDemand } from './recursiveDemand';

/** An admitted field and the results of reading its subtree. */
export interface ProjectedField {
  /** Canonical pointer for condition and publication reads. */
  readonly pointer: string;
  /** Blueprint used for this candidate's shape and placeholder kind. */
  readonly template: BlueprintNode;
  /** Requested item extent and its binding capacity for an admitted array. */
  readonly array?: ArrayProjection;
  /**
   * Held source and fold binding of a multi-kind array position, present when the solution binds
   * the projected fold there: the fold of the solved kind, or the position's current fold.
   */
  readonly fold?: FoldProjection;
  /** Formula proposal supplying this field or an enclosing shape. */
  readonly origin?: FormulaOrigin;
  /** Deferred recursive expansion requested by an admitted declaration. */
  readonly recursion?: RecursiveDemand;
  /** Whether this binding is admitted in the working projection. */
  readonly isLive: boolean;
  /** Whether the parent object's selected `required` list names this property. */
  readonly isRequired: boolean;
  /**
   * Authored layout position from the root: per step, the index among the parent's declared
   * children, or the declared child count plus the array position. Orders occurrences in preorder.
   */
  readonly rank: readonly number[];
  /** All declarations at the bound occurrence, including inactive alternatives. */
  readonly declarations: readonly BoundDeclaration[];
  /** Eligible contributions in authored order. */
  readonly selected: readonly BoundDeclaration[];
  /** Existing or provisional store slot, including its raw source. */
  readonly source: FieldSource;
  /** Authored location of the template for this occurrence. */
  readonly schemaPath: string;
  /** Selected schema metadata for the field and its reactions. */
  readonly schema: HandlerContext['jsonSchema'];
  /** Allowed JSON kinds after selection. */
  readonly types: readonly SchemaTypeName[];
  /** Empty intersection falls back to the static types. */
  readonly hasTypeConflict: boolean;
  /** Whether `types` intersects the selected declarations of more than one template of the address. */
  readonly hasCombinedTypes: boolean;
  /** Held raw source of the currently selected container or item kind, before any formula. */
  readonly held: ModelValue;
  /** Admitted input before interpretation and composition. */
  readonly raw: ModelValue;
  /** Whether an exact type read assembles the installed object's own declared properties. */
  readonly readsInstalledObject: boolean;
  /** Whether the address declares named and positioned children, so its source is read through the selected layout. */
  readonly hasSplitLayout: boolean;
  /** Interpreted value before applying the field's projection options. */
  readonly value: ModelValue;
  /** Value supplied to the parent, including absence. */
  readonly output: ModelValue;
  /** Admitted direct children in authored order. */
  readonly children: readonly ProjectedField[];
}
