/**
 * Classifies a refusal thrown while ranking a compiled graph into the short feature name `compileFormInput` returns: a
 * rule-P1a refusal (`position-feeds-items`) keeps its own name; every other ranking refusal (such as a loop through a
 * flag or container, a cross-region loop the compiled scope does not build, a prefix template reading a late
 * occurrence) is classified as `loop`.
 * @param message - The thrown error's message, starting with "unsupported: ".
 * @returns `position-…` or `loop`.
 */
export function classifyRankingRefusal(message: string): string {
  return /^unsupported: (position-[a-z-]+)/.exec(message)?.[1] ?? 'loop';
}
