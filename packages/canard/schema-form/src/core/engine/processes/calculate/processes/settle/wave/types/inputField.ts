import type { Graph } from '../../../../structures/graph/types/graph';

/** A field's declaration, independent of whether an occurrence already exists. */
export type InputField = readonly [graph: Graph, local: number];
