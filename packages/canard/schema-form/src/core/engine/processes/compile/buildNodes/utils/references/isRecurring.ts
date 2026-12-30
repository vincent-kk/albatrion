import type { AnalysisContext, ConstructionPath } from '../../../types/analysis';

/**
 * Tell whether the layout of a template waits until a value needs it, because a definition recurs through it: its shape is
 * on the way to it already, with every container it has. A condition on the way can give the field a list below that its first level
 * excludes, and what stands in the rows would never be met. Once the graph is published every layout waits, because a reader asks
 * for one level at a time.
 * @param context - Construction state.
 * @param template - The template to build.
 * @param way - The way to it.
 */
export function isRecurring(
  context: AnalysisContext,
  { shape, containers }: Pick<ConstructionPath, 'shape' | 'containers'>,
  way: ConstructionPath | undefined,
): boolean {
  if (context.isPublished) return true;
  for (let at = way; at; at = at.above)
    if (at.shape === shape && (containers & ~at.containers) === 0) return true;
  return false;
}
