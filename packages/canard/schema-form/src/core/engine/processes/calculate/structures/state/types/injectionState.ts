import type { ContributionInput } from '../../contract/types/graphInput';
import type { Report } from '../../contract/types/operationOutcome';
import type { BudgetDeclaration } from './budgetParticipant';
import type { ReactionPath } from './reactionPath';
import type { WorkList } from './workList';

/** One declared handler of a field. A field runs only the last selected one (`readSelectedHandler`). */
export interface InjectionRule {
  /** The contribution that declares the handler. */
  readonly contribution: ContributionInput;
  /** Authored order across every template. */
  readonly rank: number;
  /** Authored address and adapter callback. */
  readonly callback: NonNullable<ContributionInput['inject']>;
  /**
   * Authored coordinate named when the handler takes part in a failed settlement. One object for every template that
   * declares the handler, so it also tells whether a field ran this handler before (`OccurrenceTable.injectKey`).
   */
  readonly declaration: BudgetDeclaration;
}

/** A validated entry in the canonical order of one wave. */
export interface InjectionWrite {
  /** Address validated against the layout the wave started with. */
  readonly path: ReactionPath;
  /** Occurrence that supplied the proposal. */
  readonly owner: number;
  /** Private copy of the proposed write; undefined clears the address. */
  readonly value: unknown;
}

/** Per-operation state of the handlers and of what they and other automatic writes publish. */
export interface InjectionState {
  /** Property lifetimes that gained a region in this settlement. */
  regions: Set<number> | undefined;
  /**
   * The containers in which something changed since the handlers last read them, each with the occurrences it has to be
   * repaired for. One is noted only together with every container around it.
   */
  readonly unseen: Map<number, Set<number>>;
  /** The lists among them that can hide a handler behind the end they leave out. */
  readonly trimmedLists: WorkList;
  /** How many rows such a list showed the handlers last, once they looked in this input. */
  readonly ends: Map<number, number>;
  /** Arrays whose membership an automatic write changed. */
  readonly arrays: Set<number>;
  /** Effective handler writes in operation order. */
  readonly applied: Pick<InjectionWrite, 'owner' | 'path'>[];
  /** Canonical pointers of handler touches at publication, absent until a handler write survives. */
  touchPaths: ReadonlySet<string> | undefined;
  /** Ranked occurrence failures that survive this operation. */
  failures:
    | Map<
        string,
        {
          owner: number;
          rule: InjectionRule;
          report: Extract<
            Report,
            { kind: 'failure' | 'injectTarget' | 'virtualValues' }
          >;
          path: ReactionPath;
        }
      >
    | undefined;
  /** Authored callback guarded while it is running; undefined between calls. */
  activeHandler:
    | { readonly rule: InjectionRule; refusedPath?: string }
    | undefined;
}
