import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { refreshShownIssues } from '../../../../../../validate';
import type { OutcomeScope } from '../../../types/outcomeScope';

/**
 * Step P6 of the table for `boundary`: what the nodes show of the last validations, once the tree and its selected declarations are
 * those of the outcome (`refreshShownIssues`). The delivery tells of what changed (`queueIssueChanges`).
 * @param scope - The outcome's publication scope, after the child links and the root facts.
 */
export function refreshOutcomeIssues<Self extends FieldNodeRecord<Self>>({ target }: OutcomeScope<Self>): void {
  refreshShownIssues(target.rootNode);
}
