import type { EdgeInput } from '../../types/engineContract/formInput';
import type { FailureSink, FieldDraft } from './compiledForm';
import type { Graph } from './graph';

/**
 * One graph being compiled from `FormInput`: the form's graph or an item template, with the enclosing unit a read
 * leaves it through. Units are bound outermost first, so an enclosing unit's occurrence count is final when an
 * enclosed one reads through it.
 */
export interface CompileUnit {
  /** The graph; its fields are occurrences 0..drafts.length-1 in layout preorder. */
  readonly g: Graph;
  /** Field drafts by local occurrence. */
  readonly drafts: FieldDraft[];
  /** The enclosing unit; null for the form's graph. */
  readonly parent: CompileUnit | null;
  /** The array occurrence in the enclosing graph whose item or prefix template this unit is; -1 for the form. */
  readonly array: number;
  /** The sink the unit's formulas record into. */
  readonly sink: FailureSink;
  /** Read lists holding a placeholder `-(e + 2)` for the unit's own external `e`, rewritten to `count + e` once the unit's occurrences are all added. */
  readonly holders: number[][];
  /** Position cells by address (`I_1` and the steps from the first position), one per address, shared by its readers. */
  readonly cells: Map<string, number>;
}

/** An array field compiled in a unit whose item and prefix templates are compiled after it. */
export type PendingArray = readonly [unit: CompileUnit, id: number, edge: EdgeInput];
