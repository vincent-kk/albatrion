import type { RowRegisterAccess } from '../utils/graph/settleLayout/registers/RowRegisterAccess';
import type { LayoutRelationOwner } from '../utils/graph/settleLayout/relations/layoutRelation';
import type { ProjectedField } from './projectedField';
import type { CandidateProjection, CandidateReach } from '../utils/projection/candidate/rows/CandidateProjection';
import type { CheckpointRows, CheckpointVersion } from '../utils/projection/candidate/rows/CheckpointRows';
import type { BlueprintExpression, BlueprintGate } from '../../../blueprint';
import type { SolveInput, SolveJournal } from '../../types/solve';
import type { BoundGate } from './boundGate';
import type { FormulaCell, GateCell } from './checkpointRegister';
import type { DerivedResult } from './derivedResult';
import type { RecursiveDemand } from './recursiveDemand';
import type { RegisterTable } from './registerTable';
import type { TupleEvaluation } from './tupleEvaluation';

/** The journal of one Solve while it runs; each site that computes or changes adds its pointer. */
export type SolveJournalDraft = { readonly [Part in keyof SolveJournal]: Set<string> };

/** Registers and compiled expression index local to one solution. */
export interface ProjectionState {
  /** Immutable input shared by every projection within this calculation. */
  readonly input: SolveInput;
  /** The running Solve's journal; absent where a caller projects outside a Solve. */
  readonly journal?: SolveJournalDraft;
  /** Active expressions indexed by their authored locations. */
  readonly expressions: ReadonlyMap<string, BlueprintExpression>;
  /** Include latent equation bindings under a terminal that can open in this Solve. */
  readonly isCollectingEquations?: true;
  /** The undecided source candidate while it is being advanced. */
  readonly candidate?: CandidateProjection;
  /** Draft occurrence pages addressed by projection and publication. */
  readonly checkpoint?: CheckpointRows;
  /** Immutable candidate geometry for a prefix that does not write occurrence rows. */
  readonly projectionPages?: CheckpointVersion;
  /** Already projected local source edits that can prove the same supply in this prefix. */
  readonly collectedProjection?: ProjectedField;
  /** One private undecided prefix for every compatible branch in this layout. */
  readonly checkpointPrefix?: { state?: ProjectionState };
  /** Reached child routes under the address currently being projected. */
  readonly candidateReach?: CandidateReach;
  /** Working graph owner shared with other discovery rounds. */
  readonly layoutRelation?: LayoutRelationOwner;
  /** Decided conditions, with missing or undefined decisions suppressing both branches. */
  readonly decisions: RegisterTable<boolean | undefined>;
  /** Pure bindings reused while decisions change within this layout. */
  boundGates?: WeakMap<
    readonly BlueprintGate[],
    Map<string, readonly BoundGate[]>
  >;
  /** Held-formula registers for the selected declarations of this invocation. */
  readonly computed: RegisterTable<DerivedResult>;
  /** The latest evaluation of each virtual group's `derived` in this Solve, keyed by declaration and bound reads. */
  readonly tupleEvaluations: Map<string, TupleEvaluation>;
  /** Capacities discovered from previous complete layouts of this calculation. */
  readonly arrayPositions: ReadonlyMap<string, number>;
  /** Addresses where an exhausted loop cannot publish a replacement. */
  readonly exhaustedGateTargets?: ReadonlySet<string>;
  /** Recursive positions approved by this calculation's lineage checks. */
  readonly recursivePositions: ReadonlyMap<string, RecursiveDemand>;
}

/** Product layout state whose sweeps journal only modified register cells. */
export interface LayoutProjectionState extends ProjectionState {
  /** Gate cells and their sweep-local rollback journal. */
  readonly decisions: RowRegisterAccess<boolean | undefined, GateCell>;
  /** Derived cells and their sweep-local rollback journal. */
  readonly computed: RowRegisterAccess<DerivedResult, FormulaCell>;
}
