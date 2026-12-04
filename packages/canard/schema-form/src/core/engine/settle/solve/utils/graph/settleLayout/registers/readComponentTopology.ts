import type { LayoutRelation } from '../relations/layoutRelation';
import type { Equation } from '../../../../types/equation';

/** Relation coordinates that are meaningful across adjacent layouts. */
export interface ComponentRelation extends Pick<LayoutRelation, 'edges' | 'components'> {
  /** Authored occurrence identities shared by the graph and its completed registers. */
  readonly equations: readonly {
    readonly rule: Pick<Equation['rule'], 'key'> & {
      readonly declaration: Pick<Equation['rule']['declaration'], 'id'>;
    };
  }[];
}

/**
 * Read the canonical occurrence and predecessor evidence from its owning relation.
 * @param graph - Installed ordered relation
 * @param component - Component member ordinals in authoring order
 * @returns Occurrences, declarations and ordered writer keys for the requested component
 */
export function readComponentTopology(
  { equations, edges }: ComponentRelation,
  component: readonly number[],
) {
  return component.map((ordinal) => [
    equations[ordinal].rule.key,
    equations[ordinal].rule.declaration.id,
    edges[ordinal].map((writer) => equations[writer].rule.key).sort(),
  ]);
}
