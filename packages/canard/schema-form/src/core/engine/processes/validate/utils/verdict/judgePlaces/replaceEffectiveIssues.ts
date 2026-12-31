import type { HeldIssue } from '../../../../../structures/record';

/**
 * Put the answers of a validation among the issues in effect. The others keep their order, so a node above that shows several places
 * does not reorder what it shows.
 * @param effectiveIssues - The issues in effect before.
 * @param replacedIssues - Those at the places the validation was asked for.
 * @param answers - What it says of these places. They stand where the first one stood that they replace, or at the end.
 * @returns The issues in effect, each with its number.
 */
export const replaceEffectiveIssues = (
  effectiveIssues: readonly HeldIssue[],
  replacedIssues: ReadonlySet<HeldIssue>,
  answers: readonly HeldIssue[],
): readonly HeldIssue[] => {
  const firstIndex = effectiveIssues.findIndex((issue) =>
    replacedIssues.has(issue),
  );
  const start = firstIndex < 0 ? effectiveIssues.length : firstIndex;
  const issues = [
    ...effectiveIssues.slice(0, start),
    ...answers,
    ...effectiveIssues.slice(start).filter((issue) => !replacedIssues.has(issue)),
  ];
  issues.forEach((issue, index) => (issue.effectiveIndex = index));
  return issues;
};
