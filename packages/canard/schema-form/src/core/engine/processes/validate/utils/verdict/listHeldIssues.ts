import type { HeldIssue, VerdictPlace } from '../../../../structures/record';

/** List the issues at a place and at all places below it. */
export const listHeldIssues = (place: VerdictPlace): HeldIssue[] =>
  place.children.size
    ? [
        ...place.issues,
        ...[...place.children.values()].flatMap(listHeldIssues),
      ]
    : place.issues;
