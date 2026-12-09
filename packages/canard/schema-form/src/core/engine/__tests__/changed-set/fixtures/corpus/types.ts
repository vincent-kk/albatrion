import type { WriteOption } from '../../../../types/value';

/** Public node methods the corpus operations use, in method form like the scale-table node. */
export interface CorpusRoot {
  /** Locate a node by absolute pointer. */
  find(path: string): CorpusRoot | null | undefined;
  /** Write the node input with an optional write option. */
  setValue(value: unknown, option?: WriteOption): void;
  /** Read the committed value. */
  readonly value: unknown;
  /** Absolute pointer of the node. */
  readonly path: string;
  /** Live children of a branch node, in published order. */
  readonly children?: readonly { readonly name?: string | number }[] | null;
  /** Add a listener to the node's event stream. */
  subscribe(listener: () => void): () => void;
  /** Insert an item before a zero-based position. */
  insert?(index: number, value: unknown): unknown;
  /** Append an item. */
  push?(value: unknown): unknown;
  /** Remove the item at a zero-based position. */
  remove?(index: number): unknown;
  /** Restore the subtree's load snapshot. */
  resetSubtree?(): void;
  /** Group synchronous writes into one operation. */
  batch?(run: () => void): void;
}

/** One named operation applied to a mounted corpus form. */
export type CorpusStep = readonly [
  label: string,
  run: (root: CorpusRoot) => void,
];

/** One form of corpus K with the operations a judge observes after its load. */
export interface CorpusScene {
  /** Unique name used in test titles and recorded differences. */
  readonly name: string;
  /** Build and mount the form; the load is the first observed operation. */
  readonly mount: () => CorpusRoot;
  /** Operations in order; each label is unique within the scene. */
  readonly steps: readonly CorpusStep[];
}
