import type { RankPath } from './types/rankPath';

/**
 * Write a rank out from the root of the form.
 * @param path - The rank.
 */
export function flattenPath(path: RankPath): readonly number[] {
  const steps: (readonly number[])[] = [];
  for (let at: RankPath | undefined = path; at; at = at.around)
    steps.push(at.steps);
  return steps.reverse().flat();
}
