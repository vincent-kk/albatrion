import type {
  AnalysisContext,
  TemplateIdentity,
} from '../../../types/analysis';

/**
 * Tell whether the layout of a template waits until a value needs it, because a definition recurs through it: its shape is
 * on the path already, or a path that closed a cycle laid the same variant out before. Gates and hop counts tell apart as
 * many templates of one shape as there are paths to it, so a layout for each would grow with the number of paths.
 * @param context - Construction state; receives the variants of a cycle found here until the graph is published.
 * @param identity - The template to build.
 * @param constructing - The path to it.
 */
export function isRecurring(
  context: AnalysisContext,
  { shape, variant }: TemplateIdentity,
  constructing: AnalysisContext['constructing'],
): boolean {
  if (!constructing.has(shape))
    return context.recurrentVariants?.has(variant) ?? false;
  if (context.isPublished) return true;
  const variants = (context.recurrentVariants ??= new Set());
  let isOnCycle = false;
  for (const [passed, passedVariant] of constructing) {
    isOnCycle ||= passed === shape;
    if (isOnCycle) variants.add(passedVariant);
  }
  return true;
}
