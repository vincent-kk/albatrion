import type {
  ContributionInput,
  EdgeInput,
  ExpressionInput,
  GraphInput,
  Kind,
} from '../../contract/types/graphInput';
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
  /** For the coordinate that stands for a recursive property: every edge the fields below it were compiled from. */
  readonly regionEdges?: readonly EdgeInput[];
  /** For a list or a recursive property that several edges declare: those of its own type, which offer what lies below. */
  readonly typeEdges?: readonly EdgeInput[];
  /** Every selected contribution, in the edge's total order. */
  readonly selections: readonly ContributionInput[];
  /** Kinds solved by the type equation. */
  readonly kinds: readonly Kind[];
  /** Whether the field manages children. */
  readonly strategy: 'branch' | 'terminal';
  /** Address from the root: property names. */
  readonly segments: readonly string[];
  /** Whether the parent branch requires the field's name. */
  readonly isRequired: boolean;
  /** Static flag part. */
  readonly flags: StaticFlags;
  /** Flag expression occurrences. */
  readonly flagCells: FlagCells;
  /** Whether a formula can write the field. Where a selection chooses the declarations, `SelectedFacts.isDerived` tells it. */
  readonly isDerived: boolean;
}

/** A field's facts before its rules are bound: everything but the flag occurrences, plus its facet and type contributions. */
export interface FieldDraft extends Omit<FieldFacts, 'flagCells' | 'isDerived'> {
  /** The selections that supply facets, in total order. */
  readonly facets: readonly ContributionInput[];
  /** What restricts its types; its facets where it states no alternatives. */
  readonly typeSources: readonly ContributionInput[];
  /** No type that applies restricts the value, so the field takes any; the kinds only lay it out. */
  readonly takesEveryValue?: true;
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

/** A form compiled from `GraphInput`: its finalized graph, the static facts of each field and the site of each rule. */
export interface CompiledGraph {
  /** The finalized graph; fields are occurrences 0..fieldCount-1 in layout preorder. */
  readonly graph: Graph;
  /** Facts of each field occurrence of `graph`. */
  readonly fields: readonly FieldFacts[];
  /** Facts of each field by its graph (the form's and every item or prefix template) and local occurrence; an item field's `segments` are relative to its item's root. */
  readonly facts: ReadonlyMap<Graph, readonly FieldFacts[]>;
  /** The rule of each formula or flag, by its graph (the form's and every template) and local occurrence. */
  readonly sites: ReadonlyMap<Graph, ReadonlyMap<number, ExpressionSite>>;
  /** Reads the authored rank of a declaration and expresses it at a place, for the order of the reports. */
  readonly ranks: Pick<GraphInput, 'placeStanding' | 'readRank'>;
}
