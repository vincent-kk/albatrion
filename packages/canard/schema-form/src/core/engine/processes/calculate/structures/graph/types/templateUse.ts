import type { EdgeInput } from '../../contract/types/graphInput';
import type { Graph } from './graph';

/** One place that holds a field: its parent, or for the root of a template what repeats the template. */
export interface TemplateUse {
  /** The graph of the holder. */
  readonly graph: Graph;
  /** Its coordinate there. */
  readonly local: number;
  /** The tuple position, or a later one for the repeated item; undefined for a property that opens a recursive region. */
  readonly position?: number;
  /** Where the field is the root of a template: the edges of this place, in the order of those the template has. */
  readonly place?: {
    readonly candidates: readonly EdgeInput[];
    readonly template: { readonly owners?: readonly EdgeInput[] };
  };
}
