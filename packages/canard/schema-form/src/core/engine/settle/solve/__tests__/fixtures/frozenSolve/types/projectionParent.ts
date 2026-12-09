// Frozen from 5d8267fd8 for the independent Solve oracle.
import type {
  BlueprintChildEntry,
  BlueprintGateEdge,
  BlueprintNode,
} from '../../../../../../blueprint/index';
import type { SolveInput } from '../../../../../types/solve';
import type { FieldSource } from '../../../../../types/sourceState';
import type { FormulaOrigin } from '../../../../types/arrayProjection';
import type {
  BoundDeclaration,
  GateFrame,
} from '../../../../types/boundDeclaration';

/** The owning field's source, occurrence and admission when projecting a child. */
export interface ProjectionParent {
  /** Source and slot that own the projected child. */
  source: FieldSource;
  /** Parent address used to bind relative declarations. */
  pointer: string;
  /** Whether the parent and its selected shape admit the address. */
  isLive: boolean;
  /** Carry accepted local readings before masks for a closing owner. */
  composesClosure?: boolean;
  /** Scoped terminal input that protects the appearing child subtree. */
  openingLoad?: import('../../../../../types/sourceState').LoadProtection;
  /** Whether this edge exists only in a dormant alternative of a merged owner. */
  isDormantLayout?: boolean;
  /** Ancestor formula supplying the child's unsplit input. */
  origin?: FormulaOrigin;
  /** Working source tree of the selected owner. */
  sources: SolveInput['sources'];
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
}
