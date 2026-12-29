import type { FieldNodeRecord, IssueRuntime } from '../../../../../../structures/record';
import type { ValidationIssue } from '../../../../../validate';

/** What the changed nodes put into and take out of the root's external list. */
interface ContributionChanges {
  /** Issues the live changed nodes hold now. */
  readonly placed: ReadonlySet<ValidationIssue>;
  /** Issues any changed node contributed before. */
  readonly retired: ReadonlySet<ValidationIssue>;
}

/**
 * Compare what each changed node contributed to the root's external list with what it holds now.
 * @param runtime - Tree that holds the nodes' external issues
 * @param nodes - Nodes whose external issues changed since the last rebuild
 * @param contributions - Lists of the last rebuild; the entry of a detached node is removed
 * @returns The issues placed and retired, by reference
 */
export const collectContributionChanges = <Self extends FieldNodeRecord<Self>>(
  runtime: Pick<IssueRuntime<Self>, 'nodeErrors'>,
  nodes: readonly Self[],
  contributions: Map<unknown, readonly { dataPath: string }[]>,
): ContributionChanges => {
  const placed = new Set<ValidationIssue>();
  const retired = new Set<ValidationIssue>();
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    const previous = contributions.get(node);
    if (previous)
      for (let at = 0; at < previous.length; at++) retired.add(previous[at]);
    if (node.isDetached) {
      contributions.delete(node);
      continue;
    }
    const list = runtime.nodeErrors?.get(node);
    if (list) for (let at = 0; at < list.length; at++) placed.add(list[at]);
  }
  return { placed, retired };
};
