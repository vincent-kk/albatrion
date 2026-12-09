import type {
  BlueprintChildEntry,
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../blueprint';
import type { NodeStrategy } from '../../../types/strategy';
import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { HandlerContext } from '../../types/solvedState';
import type { SolveInput } from '../../types/solve';
import type { SourceTransition } from '../../types/sourceCandidate';
import type { FieldSource } from '../../types/sourceState';
import type { ArrayProjection, FormulaOrigin } from './arrayProjection';
import type { BoundDeclaration } from './boundDeclaration';
import type { RecursiveDemand } from './recursiveDemand';
import type { SelectedControl } from './selectedControl';

/** Data shared by admitted and latent field projections. */
interface ProjectedFieldData {
  /** Canonical pointer for condition and publication reads. */
  readonly pointer: string;
  /** Blueprint used for this candidate's shape and placeholder kind. */
  readonly template: BlueprintNode;
  /** Exact opaque payload pending commit for this field. */
  readonly terminalSource?: { readonly value: ModelValue };
  /** Accepted local value assembled recursively for a closing ancestor. */
  readonly closureValue?: ModelValue;
  /** Whether otherwise opaque descendants participate in a closing calculation. */
  readonly isClosing?: true;
  /** Terminal input distributed at this opening for the duration of the operation. */
  readonly opening?: import('../../types/sourceState').StrategyOpening;
  /** Load of the closest opening whose children include this field. */
  readonly openingLoad?: import('../../types/sourceState').LoadProtection;
  /** Latent bindings for graph discovery, excluded from readings and publication. */
  readonly equationChildren?: readonly ProjectedField[];
  /** Authored edge selected for the record, when this is a child occurrence. */
  readonly entry?: BlueprintChildEntry;
  /** First authored item's kind when none of the position's declarations are selected. */
  readonly inactiveKind: BlueprintNode['kind'];
  /** Requested item extent and its binding capacity for an admitted array. */
  readonly array?: ArrayProjection;
  /** Whether the selected templates admit a public branch layout. */
  readonly hasChildLayout: boolean;
  /** Whether the selected kinds admit array operations. */
  readonly canEditArray: boolean;
  /** Template supplying array positions when the selected branch has declared items. */
  readonly arrayTemplate?: BlueprintNode['id'];
  /** Working source replacement staged only for a completed Solve. */
  readonly transition?: SourceTransition;
  /** Formula proposal supplying this field or an enclosing shape. */
  readonly origin?: FormulaOrigin;
  /** Deferred recursive expansion requested by an admitted declaration. */
  readonly recursion?: RecursiveDemand;
  /** An address seen solely through alternate layouts that the owner did not select. */
  readonly isDormantLayout?: boolean;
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
  /** Eligible declarations supplying settings and schema facets. */
  readonly facets: readonly BoundDeclaration[];
  /** Selected formula control, including a declaration explicitly clearing the formula. */
  readonly derivedChoice?: SelectedControl<BoundDeclaration>;
  /** Selected default and the receiving field's authored priority. */
  readonly defaultChoice?: {
    readonly rule: SelectedControl<BoundDeclaration>;
    readonly target: BoundDeclaration;
  };
  /** Existing or provisional store slot, including its raw source. */
  readonly source: FieldSource;
  /** Candidate-owned descendants when this field uses a displaced source tree. */
  readonly candidateSources?: SolveInput['sources'];
  /** Authored location of the template for this occurrence. */
  readonly schemaPath: string;
  /** Selected schema metadata for the field and its reactions. */
  readonly schema: HandlerContext['jsonSchema'];
  /** Renderer schema assembled from the selected declarations. */
  readonly effective: EffectiveSchema;
  /** Allowed JSON kinds after selection. */
  readonly types: readonly SchemaTypeName[];
  /** Empty intersection falls back to the static types. */
  readonly hasTypeConflict: boolean;
  /** Held raw source of the currently selected container or item kind, before any formula. */
  readonly held: ModelValue;
  /** Admitted input before interpretation and composition. */
  readonly raw: ModelValue;
  /** Whether the field reads a deciding formula or inherits one from its parent. */
  readonly isSuppliedByFormula: boolean;
  /** Whether the address declares named and positioned children, so its source is read through the selected layout. */
  readonly hasSplitLayout: boolean;
  /** Whether this live field rejects its held source, with empty items exempt. */
  readonly isMisfit: boolean;
  /** Interpreted value before applying the field's projection options. */
  readonly value: ModelValue;
  /** Value supplied to the parent, including absence. */
  readonly output: ModelValue;
  /** Child lookup for selected kinds during initialization. */
  readonly loadChildren?: Pick<ReadonlyMap<FieldPath[number], ProjectedField>, 'get' | 'keys'>;
  /** Admitted direct children in authored order. */
  readonly children: readonly ProjectedField[];
}

/** Admission pairs a live reading with the strategy selected by its declarations. */
export type FieldAdmission =
  | { readonly isLive: true; readonly strategy: NodeStrategy }
  | { readonly isLive: false; readonly strategy?: never };

/** Projection data before lazy schema metadata is bound. */
export type UnboundProjectedField = Omit<ProjectedFieldData, 'schema'> &
  FieldAdmission;

/** Provisional field and its subtree, including latent candidates for discovery. */
export type ProjectedField = ProjectedFieldData & FieldAdmission;
