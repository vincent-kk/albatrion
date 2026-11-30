import type {
  BlueprintChildEntry,
  BlueprintGateEdge,
  BlueprintNode,
  SchemaTypeName,
} from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import type { FormulaOrigin } from './arrayProjection';
import type { BoundDeclaration, GateFrame } from './boundDeclaration';
import type { FoldProjection } from './foldProjection';

/** The owning field's source, occurrence and admission when projecting a child. */
export interface ProjectionParent {
  /** Source and slot that own the projected child. */
  source: FieldSource;
  /** Parent address used to bind relative declarations. */
  pointer: string;
  /** Whether the parent and its selected shape admit the address. */
  isLive: boolean;
  /** Ancestor formula supplying the child's unsplit input. */
  origin?: FormulaOrigin;
  /** Shared source of the position's competing array folds. */
  fold?: FoldProjection;
  /** Whether a parent fold supplies the input independently of installed child slots. */
  usesFoldInput?: boolean;
  /** Authored shape keys already visited along this branch. */
  ancestors: ReadonlySet<string>;
  /** Declarations through which the parent can contribute child controls. */
  declarations: readonly BoundDeclaration[];
  /** Owner frame linked directly from each ordinary child. */
  gateFrame: GateFrame;
  /** Incoming positional edge when this parent projects an array element. */
  itemEdge?: Extract<BlueprintGateEdge, 'item' | 'prefix'>;
  /** Names required by the parent's effective object schema. */
  requiredNames?: readonly unknown[];
  /** Child position within each ancestor's authored layout. */
  rank: readonly number[];
  /** Container template used to locate sibling declarations of this address. */
  host?: BlueprintNode;
  /** The owner's virtual group edges, which declare controls for their members. */
  groups?: readonly BlueprintChildEntry[];
  /** Position-level admission and types, when this child competes with other kind folds. */
  position?: {
    readonly isLive: boolean;
    readonly types?: readonly SchemaTypeName[];
    readonly hasTypeConflict?: boolean;
  };
}
