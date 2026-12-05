import type { LayoutRelation } from '../relations/layoutRelation';

/** Relation coordinates that are meaningful across adjacent layouts. */
export interface ComponentRelation extends Pick<LayoutRelation, 'edges' | 'components' | 'readerIds' | 'readerRows'> {
  /** Authored rule coordinates shared by the layout and its completed registers. */
  readonly occurrences: {
    rule(ordinal: number): { readonly key: string; readonly declaration: { readonly id: number } };
  };
}

/**
 * Read the canonical occurrence and predecessor evidence from its owning relation.
 * @param graph - Installed ordered relation
 * @param component - Component member ordinals in authoring order
 * @returns Occurrences, declarations and ordered writer keys for the requested component
 */
export function readComponentTopology(
  { occurrences, edges }: ComponentRelation,
  component: readonly number[],
) {
  return component.map((ordinal) => [
    occurrences.rule(ordinal).key,
    occurrences.rule(ordinal).declaration.id,
    edges[ordinal].map((writer) => occurrences.rule(writer).key).sort(),
  ]);
}
