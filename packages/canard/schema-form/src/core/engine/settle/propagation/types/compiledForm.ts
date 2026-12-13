import type {
  ContributionInput,
  EdgeInput,
  ExpressionInput,
  FormInput,
  Kind,
} from '../../types/engineContract/formInput';
import type { Graph } from './graph';

import type { StaticFlags } from './staticFlags';

/** Flag occurrences of a field by flag name; -1 when the flag has no expression. */
export interface FlagCells {
  /** Occurrence of the `visible` expression. */
  readonly visible: number;
  /** Occurrence of the `readOnly` expression. */
  readonly readOnly: number;
  /** Occurrence of the `disabled` expression. */
  readonly disabled: number;
}

/**
 * The static facts of one field occurrence that a reading publishes besides the propagated state. They are fixed for
 * the occurrence's live lifetime. A compiled direct gate can admit or withdraw the whole declaration.
 */
export interface FieldFacts {
  /** The edge that binds the field (the merge anchor and the only candidate). */
  readonly edge: EdgeInput;
  /** Every selected contribution, in the edge's total order. */
  readonly selections: readonly ContributionInput[];
  /** Kinds solved by the type equation. */
  readonly kinds: readonly Kind[];
  /** Whether the field manages children. */
  readonly strategy: 'branch' | 'terminal';
  /** Address from the root: property names. */
  readonly segments: readonly string[];
  /** Whether the parent branch requires the field's name (MODEL 114). */
  readonly isRequired: boolean;
  /** Static flag part. */
  readonly flags: StaticFlags;
  /** Flag expression occurrences. */
  readonly flagCells: FlagCells;
  /** Whether a formula is selected for the field. */
  readonly isDerived: boolean;
}

/** A field's facts before its rules are bound: everything but the flag occurrences, plus its facet contributions. */
export interface FieldDraft extends Omit<FieldFacts, 'flagCells' | 'isDerived'> {
  /** The selections that supply facets, in total order. */
  readonly facets: readonly ContributionInput[];
}

/** What one expression evaluation failure is attached to: the occurrence whose formula threw, and its rule. */
export interface ExpressionSite {
  /** The field the rule belongs to (the host; in the compiled scope, also the target). */
  readonly field: number;
  /** The rule's subject. */
  readonly subject: 'derived' | 'flag' | 'gate';
  /** The authored expression. */
  readonly expression: ExpressionInput;
}

/**
 * The failures of the operation being run, by occurrence: the latest cause of a formula that threw, removed when the
 * same occurrence later evaluates normally (MODEL "A declaration that throws"). Cleared by the engine before each
 * operation; written by the compiled formulas.
 */
export interface FailureSink {
  /** Latest cause by formula occurrence. */
  causes: Map<number, unknown> | undefined;
  /** Site of each formula occurrence. */
  readonly sites: Map<number, ExpressionSite>;
}

/** A form compiled from `FormInput`: its finalized graph, the static facts of each field and the failure sink. */
export interface CompiledForm {
  /** The finalized graph; fields are occurrences 0..fieldCount-1 in layout preorder. */
  readonly graph: Graph;
  /** Facts of each field occurrence of `graph`. */
  readonly fields: readonly FieldFacts[];
  /** Facts of each field by its graph (the form's and every item or prefix template) and local occurrence; an item field's `segments` are relative to its item's root. */
  readonly facts: ReadonlyMap<Graph, readonly FieldFacts[]>;
  /** Per graph and local field occurrence: whether its subtree, itself included, holds an array field. */
  readonly arraysBelow: ReadonlyMap<Graph, readonly boolean[]>;
  /** Occurrence of the whole form context. */
  readonly contextSlot: number;
  /** Failures recorded by the compiled formulas. */
  readonly failures: FailureSink;
  /** The declarations' authored order, used for the delivery of rule failures. */
  readonly compareContributions: FormInput['compareContributions'];
}
