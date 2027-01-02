import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord, IssueRuntime } from '../../../../../../structures/record';
import type { ValidationIssue } from '../../../../../validate';

/** What the changed nodes put into and take out of the root's external list. */
interface ContributionChanges {
  /** Issues the live changed nodes hold now. */
  readonly placed: ReadonlySet<ValidationIssue>;
  /** Issues a changed node contributed before, or held when it left, and no unchanged node holds. */
  readonly retired: ReadonlySet<ValidationIssue>;
}

/**
 * Compare what each changed node contributed to the root's external list with what it holds now.
 * A node that left gives up what it holds with what it contributed, since the root can have been given the same
 * references in the entry it left in.
 * @param runtime - Tree that holds the nodes' external issues; loses those of a detached node
 * @param nodes - Nodes whose external issues changed since the last rebuild
 * @param contributions - Lists of the last rebuild, with what a node took and gave up since; the entry of a detached node is removed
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
      for (const issue of runtime.nodeErrors?.get(node) ?? EMPTY_ARRAY)
        retired.add(issue);
      runtime.nodeErrors?.delete(node);
      contributions.delete(node);
      continue;
    }
    const list = runtime.nodeErrors?.get(node);
    if (list) for (let at = 0; at < list.length; at++) placed.add(list[at]);
  }
  if (retired.size) keepSharedIssues(retired, contributions, new Set(nodes));
  return { placed, retired };
};

/**
 * Take back the issues that a node outside this rebuild still holds.
 * @param retired - Issues the changed nodes contributed before; loses those held elsewhere
 * @param contributions - What each node contributed to the root's list
 * @param changed - Nodes whose own lists decide by what they hold now
 */
const keepSharedIssues = (
  retired: Set<ValidationIssue>,
  contributions: ReadonlyMap<unknown, readonly { dataPath: string }[]>,
  changed: ReadonlySet<unknown>,
): void => {
  for (const [node, list] of contributions)
    if (!changed.has(node)) for (const issue of list) retired.delete(issue);
};
