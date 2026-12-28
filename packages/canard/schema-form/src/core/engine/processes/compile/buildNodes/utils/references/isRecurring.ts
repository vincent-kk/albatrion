import type {
  AnalysisContext,
  TemplateIdentity,
} from '../../../types/analysis';

/**
 * Tell whether the layout of a template waits until a value needs it, because a definition recurs through it: its shape is
 * on the path already, or a path that closed a cycle laid the same variant out before. Gates and hop counts tell apart as
 * many templates of one shape as there are paths to it, so a layout for each would grow with the number of paths. A path
 * that ends at a known variant leads into its cycle, so what it passed since the cycle began waits as well. Once the graph
 * is published every layout waits, because a reader asks for one level at a time.
 * @param context - Construction state; receives the variants the path passed until the graph is published.
 * @param identity - The template to build.
 * @param constructing - The path to it.
 */
export function isRecurring(
  context: AnalysisContext,
  { shape, variant }: TemplateIdentity,
  constructing: AnalysisContext['constructing'],
): boolean {
  if (context.isPublished) return true;
  if (!constructing.has(shape) && !context.recurrentVariants?.has(variant))
    return false;
  const variants = (context.recurrentVariants ??= new Set());
  let isInCycle = false;
  for (const [passed, passedVariant] of constructing) {
    isInCycle ||= passed === shape || variants.has(passedVariant);
    if (isInCycle) variants.add(passedVariant);
  }
  return true;
}
