import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { IssueChanges, VerdictPlace } from '../../../../../structures/record';

/**
 * Show the issues of a place and of all below it with the address they have now. One that is back where the last delivery or the validator
 * left it is that object again, so nobody hears of a move that a batch takes back.
 * @param place - The place.
 * @param path - Its address now.
 * @param movedIssues - What each issue that moved was shown as at the last delivery.
 */
export const readdressIssues = <Self>(
  place: VerdictPlace,
  path: string,
  movedIssues: IssueChanges<Self>['movedIssues'],
): void => {
  for (const issue of place.issues) {
    const { givenIssue, shownIssue } = issue;
    const delivered = movedIssues.get(issue) ?? shownIssue;
    movedIssues.set(issue, delivered);
    issue.shownIssue = [delivered, givenIssue].find(
      ({ dataPath }) => dataPath === path,
    ) ?? { ...givenIssue, dataPath: path };
  }
  for (const child of place.children.values())
    readdressIssues(child, appendSegment(path, child.name), movedIssues);
};
