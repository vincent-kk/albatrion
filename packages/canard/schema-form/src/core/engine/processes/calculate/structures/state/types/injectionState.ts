import type { BudgetDeclaration } from './budgetParticipant';
import type { ContributionInput } from '../../contract/types/graphInput';
import type { Report } from '../../contract/types/operationOutcome';
import type { ReactionAncestry, ReactionLedger, ReactionPath } from './reactionLineage';
import type { LayoutAuthority, LayoutProposal } from './layoutProposal';

/** One declared handler of a field. A field runs only the last selected one (`readSelectedHandler`). */
export interface InjectionRule {
  /** The contribution that declares the handler. */
  readonly contribution: ContributionInput;
  /** Authored order across every template. */
  readonly rank: number;
  /** Authored address and adapter callback. */
  readonly callback: NonNullable<ContributionInput['inject']>;
  /** Authored coordinate of the handler's firing charge. */
  readonly declaration: BudgetDeclaration;
}

/** A validated entry in the layer's canonical merge order. */
export interface InjectionWrite {
  /** Fixed-route address validated against the layer's frozen graph. */
  readonly path: ReactionPath;
  /** Occurrence that supplied the proposal. */
  readonly owner: number;
  /** Private copy of the proposed write. */
  readonly value: unknown;
  /** The firing's charged ancestry. */
  readonly ancestry: ReactionAncestry;
  /** Field and authored declaration whose handler supplied this entry. */
  readonly origin: { readonly sourcePath: string; readonly schemaPath: string };
}

/** Per-operation state used by injection barriers and publication. */
export interface InjectionState {
  /** Pre-layer count and volume ledger. */
  readonly ledger: ReactionLedger;
  /** Ancestry by lifetime within this settlement. */
  readonly ancestry: Map<number, ReactionAncestry>;
  /** Occurrences born in the current write step, in allocation order. */
  readonly births: Set<number>;
  /** Ancestry of the effective write currently allocating instances. */
  writeAncestry?: ReactionAncestry;
  /** Join of the current Solve's effective rule writes. */
  solveAncestry?: ReactionAncestry;
  /** Completed equation proposals awaiting their common layout boundary. */
  layoutProposals?: Map<number, LayoutProposal>;
  /** Formula authority inherited while installing one admitted container. */
  installingLayout?: { readonly id: number; readonly authority: LayoutAuthority };
  /** Number of extent changes by array during the current Solve. */
  extentChanges?: Map<number, number>;
  /** Held property lifetimes that gained a region in this settlement. */
  regions?: Set<number>;
  /** Cells whose output could change over the preceding projection. */
  readonly dirty: Set<number>;
  /** Latest complete layer outputs, indexed by reached occurrence. */
  readonly output: Map<number, unknown>;
  /** Arrays whose membership an injection touched. */
  readonly arrays: Set<number>;
  /** Accepted load containers, whose supplied positions or undeclared keys must survive reactions. */
  readonly loadedContainers: Map<number, Record<string, unknown> | unknown[]>;
  /** Attached fields in the load scope, whose observation starts empty. */
  readonly loadScope: Set<number>;
  /** Effective handler writes in operation order, discarded on checkpoint rollback. */
  readonly applied: Pick<InjectionWrite, 'owner' | 'path'>[];
  /** Canonical pointers of handler touches at publication, absent until a handler write survives. */
  touchPaths: ReadonlySet<string> | undefined;
  /** Ranked occurrence failures that survive this operation. */
  failures: Map<string, { owner: number; rule: InjectionRule; report: Extract<Report, {kind: 'failure' | 'injectTarget' | 'virtualValues'}>; path: ReactionPath }> | undefined;
  /** Reentry refusals, delivered before declaration failures. */
  warnings: Report[] | undefined;
  /** Authored callback guarded while it is running. */
  activeHandler?: { readonly rule: InjectionRule; refusedPath?: string };
  /** Budget error saved across rollback to the first Solve. */
  budget?: Extract<Report, {kind: 'budget'}>;
}
