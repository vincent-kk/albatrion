import type { ContributionInput } from '../../contract/types/graphInput';
import type { Report } from '../../contract/types/operationOutcome';
import type { BudgetDeclaration } from './budgetParticipant';
import type { ReactionPath } from './reactionPath';
import type { WorkList } from './workList';

/** One declared handler of a field. A field runs only the last selected one (`readSelectedHandler`). */
export interface InjectionRule {
  /** The contribution that declares the handler. */
  readonly contribution: ContributionInput;
  /**
   * The rank of the declaration at this place: from the root of the form, or from the root of the enclosing template that
   * stands at several places (`readHandlerRank`).
   */
  readonly rank: readonly number[];
  /** Authored address and adapter callback. */
  readonly callback: NonNullable<ContributionInput['inject']>;
  /**
   * Authored coordinate named when the handler takes part in a failed settlement. One object for every template that
   * declares the handler, so it also tells whether a field ran this handler before (`OccurrenceTable.injectKey`).
   */
  readonly declaration: BudgetDeclaration;
}

/** One run of a handler, which a report about its entries names. */
interface InjectionSource {
  readonly rule: InjectionRule;
  /** The rank of the handler from the root of the form, which orders the reports before the address. */
  readonly rank: readonly number[];
  /** The field's address, which orders the reports. */
  readonly path: ReactionPath;
  readonly host: Extract<Report, { kind: 'injectTarget' }>['host'];
}

/** A validated entry in the canonical order of one wave. */
export interface InjectionWrite {
  /** The part of the address that fields take in the layout the wave started with. */
  readonly path: ReactionPath;
  /** The names after `path`, which no field takes: they lie inside the value of the last field. */
  readonly below: readonly string[];
  /** The address as the handler wrote it. */
  readonly pointer: string;
  /** The place of the entry in the return, which decides what the run reports. */
  readonly place: number;
  /** The run that returned the entry. */
  readonly source: InjectionSource;
  /** Occurrence that supplied the proposal. */
  readonly owner: number;
  /** Private copy of the proposed write; undefined clears the address. */
  readonly value: unknown;
}

/** How many rows a list shows that leaves out the empty ones at its end. */
export interface ShownEnd {
  /** Before the input. The commit asks for the same number. Undefined where the list showed every row then. */
  readonly before: number | undefined;
  /** When the handlers looked last; infinite for a list that shows every row. */
  readonly last: number;
}

/** Per-operation state of the handlers and of what they and other automatic writes publish. */
export interface InjectionState {
  /** Property lifetimes that gained a region in this settlement. */
  regions: Set<number> | undefined;
  /**
   * The containers in which something changed since the handlers last read them, each with the occurrences it has to be
   * repaired for. One is noted only together with every container around it. Undefined in a form without handlers.
   */
  readonly unseen: Map<number, Set<number>> | undefined;
  /** The lists among them that can hide a handler behind the end they leave out. */
  readonly trimmedLists: WorkList;
  /**
   * Where such a list ended, once the handlers looked in this input or the list started or stopped leaving its end out.
   */
  readonly ends: Map<number, ShownEnd>;
  /** Arrays whose membership an automatic write changed. */
  readonly arrays: Set<number>;
  /** Effective handler writes in operation order. */
  readonly applied: Pick<InjectionWrite, 'owner' | 'path'>[];
  /** Canonical pointers of handler touches at publication, absent until a handler write survives. */
  touchPaths: ReadonlySet<string> | undefined;
  /** What the last run of each handler failed at, by field and declaration, which survives this operation. */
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
          /** The rank of the handler from the root of the form. */
          rank: readonly number[];
          path: ReactionPath;
          /** The place of the failed entry in the return, before every entry for a handler that threw. */
          place: number;
        }
      >
    | undefined;
  /** Authored callback guarded while it is running; undefined between calls. */
  activeHandler:
    | { readonly rule: InjectionRule; refusedPath?: string }
    | undefined;
}
